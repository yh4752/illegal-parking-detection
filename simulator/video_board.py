"""Video playback board. Each playback cue is stored before publishing to MQTT."""
import json
import os
import re
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import paho.mqtt.client as mqtt
from device import State, VALIDATORS, configure_transport, event

CUES = {9: ('EVENT_STARTED', 'OBSERVING'), 10: ('STOP_CONFIRMED', 'STOP_CONFIRMED'),
        38: ('EVENT_CLOSED_EXIT', 'CLOSED_EXIT')}
TOPIC = 'parking/v2/devices/edge-01'
state = State(Path('/state/video-board.sqlite'))
state.db.execute('CREATE TABLE IF NOT EXISTS cue(run TEXT, second INTEGER, payload TEXT, PRIMARY KEY(run,second))')


def payload_for(run, second):
    rows = dict(state.db.execute('SELECT second,payload FROM cue WHERE run=?', (run,)))
    if second in rows:
        return json.loads(rows[second])
    if len(rows) >= len(CUES) or list(CUES)[len(rows)] != second:
        raise ValueError('unexpected cue')
    message = event(state, 'exit' if second == 38 else 'started')
    record, snapshot = message['event'], message['snapshot']
    kind, status = CUES[second]
    event_id = 'video-' + run
    message.update(event_id=event_id, event_type=kind)
    if rows:
        first = json.loads(rows[9])
        message['boot_id'] = first['boot_id']
    start = json.loads(rows[9])['occurred_at'] if rows else message['occurred_at']
    # The vehicle starts moving around 34 s. Exit confirmation follows at 38 s.
    stopped_ms = (min(second, 34) - 9) * 1000
    record.update(event_id=event_id, started_at=start, state=status,
                  guidance_count=0, continuous_stop_ms=stopped_ms)
    snapshot.update(current_event_id=event_id, incident_state=status, boot_id=message['boot_id'],
                    guidance_count=0, continuous_stop_ms=stopped_ms)
    VALIDATORS['EventMessage'].validate(message)
    with state.db:
        state.db.execute('INSERT INTO cue VALUES(?,?,?)', (run, second, json.dumps(message)))
    return message


def publish_and_confirm(message):
    ack = None
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, protocol=mqtt.MQTTv5)

    def connected(client, *_):
        client.subscribe(TOPIC + '/acks', qos=1)

    def subscribed(client, *_):
        client.publish(TOPIC + '/events', json.dumps(message), qos=1)

    def received(_, __, packet):
        nonlocal ack
        body = json.loads(packet.payload)
        if (not packet.retain and VALIDATORS['Ack'].is_valid(body)
                and body['device_id'] == 'edge-01' and body['message_id'] == message['message_id']):
            ack = body['status']

    client.on_connect, client.on_subscribe, client.on_message = connected, subscribed, received
    ca = os.environ.get('BOARD_MQTT_CA')
    configure_transport(client, ca, os.environ.get('BOARD_MQTT_USER'), os.environ.get('BOARD_MQTT_PASSWORD_FILE'))
    client.connect(os.environ.get('BOARD_MQTT_HOST', 'mosquitto'), 8883 if ca else 1883)
    try:
        deadline = time.monotonic() + 4
        while ack is None and time.monotonic() < deadline:
            if client.loop(timeout=.1) != mqtt.MQTT_ERR_SUCCESS:
                break
        return ack in ('STORED', 'DUPLICATE')
    finally:
        client.disconnect()


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        match = re.fullmatch(r'/video-board/([a-f0-9-]{36})/(9|10|38)', self.path)
        if not match or self.headers.get('X-Playback-Cue') != '1':
            self.send_error(400)
            return
        try:
            message = payload_for(match[1], int(match[2]))
            self.send_response(204 if publish_and_confirm(message) else 503)
        except ValueError:
            self.send_response(409)
        except OSError:
            self.send_response(503)
        self.end_headers()


HTTPServer(('', 8090), Handler).serve_forever()
