"""Video playback board. Each playback cue is stored before publishing to MQTT."""
import copy
import json
import os
import time
import uuid
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import paho.mqtt.client as mqtt
from device import EXAMPLES, State, VALIDATORS, configure_transport, event, utc

CUES = {9: ('EVENT_STARTED', 'OBSERVING'), 10: ('STOP_CONFIRMED', 'STOP_CONFIRMED'),
        38: ('EVENT_CLOSED_EXIT', 'CLOSED_EXIT')}
TOPIC = 'parking/v2/devices/edge-01'
state = State(Path(os.environ.get('BOARD_STATE', '/state/video-board.sqlite')))
state.db.execute('CREATE TABLE IF NOT EXISTS cue(run TEXT, second INTEGER, payload TEXT, PRIMARY KEY(run,second))')


state.db.execute('CREATE TABLE IF NOT EXISTS video_latest(id INTEGER PRIMARY KEY, seq INTEGER, payload TEXT)')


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


def mqtt_client():
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, protocol=mqtt.MQTTv5)

    ca = os.environ.get('BOARD_MQTT_CA')
    configure_transport(client, ca, os.environ.get('BOARD_MQTT_USER'), os.environ.get('BOARD_MQTT_PASSWORD_FILE'))
    return client


def connect(client):
    client.connect(os.environ.get('BOARD_MQTT_HOST', 'mosquitto'), 8883 if os.environ.get('BOARD_MQTT_CA') else 1883)


def publish_and_confirm(message):
    ack = None
    client = mqtt_client()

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
    connect(client)
    try:
        deadline = time.monotonic() + 4
        while ack is None and time.monotonic() < deadline:
            if client.loop(timeout=.1) != mqtt.MQTT_ERR_SUCCESS:
                break
        return ack in ('STORED', 'DUPLICATE')
    finally:
        client.disconnect()


# One server-owned timeline for the single field recording.
DURATION = 39.67
state.db.execute('CREATE TABLE IF NOT EXISTS playback(id INTEGER PRIMARY KEY, run TEXT, started REAL, confirmed INTEGER)')


def session():
    row = state.db.execute('SELECT run,started,confirmed FROM playback WHERE id=1').fetchone()
    if not row:
        return dict(run=None, position=0, confirmed=0, playing=False)
    run, started, confirmed = row
    elapsed = max(0, time.time() - started)
    return dict(run=run, position=min(elapsed, DURATION), confirmed=confirmed,
                playing=elapsed < DURATION or confirmed < len(CUES))


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.headers.get('X-Playback-Cue') != '1':
            self.send_error(400)
            return
        current = session()
        if self.path == '/video-board/start':
            # Compare the previous run so delayed/retried starts cannot create another run.
            if not current['playing'] and self.headers.get('X-Previous-Run', '') == (current['run'] or ''):
                with state.db:
                    state.db.execute('INSERT OR REPLACE INTO playback VALUES(1,?,?,0)',
                                     (uuid.uuid4().hex, time.time()))
                current = session()
        elif self.path != '/video-board/session':
            self.send_error(404)
            return
        body = json.dumps(current).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class BoardServer(HTTPServer):
    next_heartbeat = 0.0

    next_attempt = 0.0

    def service_actions(self):
        current = session()
        index = current['confirmed']
        if current['playing'] and index < len(CUES):
            second = list(CUES)[index]
            if current['position'] >= second and time.monotonic() >= self.next_attempt:
                message = payload_for(current['run'], second)
                try:
                    stored = publish_and_confirm(message)
                except OSError:
                    stored = False
                if stored:
                    with state.db:
                        state.db.execute('INSERT OR REPLACE INTO video_latest VALUES(1,?,?)',
                                         (message['device_seq'], json.dumps(message)))
                        state.db.execute('UPDATE playback SET confirmed=? WHERE id=1', (index + 1,))
                else:
                    self.next_attempt = time.monotonic() + 2

        if time.monotonic() < self.next_heartbeat:
            return
        self.next_heartbeat = time.monotonic() + 5
        row = state.db.execute('SELECT payload FROM video_latest WHERE id=1').fetchone()
        if row is None:
            return
        latest = json.loads(row[0])
        heartbeat = copy.deepcopy(EXAMPLES['heartbeat'])
        seq, now = state.seq(), utc()
        snapshot = latest['snapshot']
        snapshot.update(device_seq=seq, observed_at=now)
        snapshot['clock_status'].update(last_sync_at=now,sync_age_ms=0)
        heartbeat.update(message_id='hb-' + uuid.uuid4().hex, boot_id=latest['boot_id'], event_id=latest['event_id'],
                         device_seq=seq, occurred_at=now, snapshot=snapshot, fps=0, pending_message_count=0)
        VALIDATORS['Heartbeat'].validate(heartbeat)
        client = mqtt_client()
        try:
            connect(client)
            client.publish(TOPIC + '/heartbeat', json.dumps(heartbeat), qos=0)
        except OSError:
            pass
        finally:
            client.disconnect()


BoardServer(('', 8090), Handler).serve_forever(poll_interval=.1)
