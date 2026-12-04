import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { EventDetail } from '../../api/types';
import { useQuery } from '../../api/useQuery';
import { ErrorNotice } from '../../components/Feedback';
import { camera, date, demoZone, duration, reasons, states } from '../../components/labels';
import { videoCues } from './useVideoBoard';
import './field-desk.css';

export function FieldReports({ detail, syncError }: { detail?: EventDetail; syncError: boolean }) {
  const { data, error, refresh } = useQuery(demoZone, (signal) => api.zone(demoZone, signal), 5000);
  const snapshot = data?.snapshot;
  const messages = detail?.messages ?? [];
  const latest = messages.at(-1);
  const event = detail?.event;
  const state = event?.state;
  const closed = state === 'CLOSED_EXIT';
  return (
    <>
      <section className="field-receiver" aria-label="현장 수신 정보">
        <div className="receiver-heading">
          <h2>보드 수신</h2>
          <span className="report-health" data-health={error ? undefined : data?.connection_state}>
            {error
              ? '조회 실패'
              : data
                ? { ONLINE: '연결됨', STALE: '응답 지연', OFFLINE: '연결 미확인' }[
                    data.connection_state
                  ]
                : '조회 중'}
          </span>
        </div>
        <div className="field-signal" data-state={state} key={latest?.message_id ?? 'waiting'}>
          <div className="signal-source">
            최근 사건 신호 <code>{latest?.event_type ?? '—'}</code>
          </div>
          <strong className="board-state" role="status">
            <i aria-hidden="true" className="signal-mark">
              {closed ? '↗' : state === 'STOP_CONFIRMED' ? 'Ⅱ' : state ? '◎' : '·'}
            </i>
            <span>
              {closed ? '차량 이탈' : state ? states[state] : '신호 대기'}
              {closed && <small>사건 종료</small>}
            </span>
          </strong>
        </div>
        {syncError && <p role="alert">사건 기록 연결 지연 · 재연결 중</p>}
        <dl className="device-readings">
          <div>
            <dt>송신 장치</dt>
            <dd>{latest?.device_id ?? '첫 신호 대기'}</dd>
          </div>
          <div>
            <dt>연속 정차 보고</dt>
            <dd>{latest ? duration(latest.snapshot.continuous_stop_ms) : '—'}</dd>
          </div>
          {!error && (
            <>
              <div>
                <dt>마지막 장치 응답</dt>
                <dd>{date(data?.last_heartbeat_at)}</dd>
              </div>
              <div>
                <dt>마지막 상태 수신</dt>
                <dd>{date(data?.received_at)}</dd>
              </div>
              <div>
                <dt>카메라 보고</dt>
                <dd>{snapshot ? camera[snapshot.camera_health] : '첫 보고 대기'}</dd>
              </div>
            </>
          )}
        </dl>
        {error && <ErrorNotice error={error} retry={error.status === 403 ? undefined : refresh} />}
        {!error && !!snapshot?.reason_codes.length && (
          <p>확인 사유 · {snapshot.reason_codes.map((code) => reasons[code] ?? code).join(', ')}</p>
        )}
      </section>
      <section className="field-ledger board-log" aria-label="가상 보드 사건">
        <header>
          <h2>
            보드 수신 기록 <span>{messages.length}건</span>
          </h2>
          {event && <Link to={'/events/' + event.event_id}>저장된 사건 보기 ↗</Link>}
        </header>
        <div className="ledger-columns ledger-labels" aria-hidden="true">
          <span>영상 시점</span>
          <span>사건 신호</span>
          <span>장치 발생 시각 · KST</span>
          <span>송신 순번</span>
        </div>
        <ol>
          {messages.map((message) => {
            const cue = videoCues.find((item) => item.type === message.event_type);
            return (
              <li key={message.message_id} data-kind={message.event_type}>
                <details>
                  <summary
                    className="ledger-columns"
                    aria-label={(cue?.label ?? message.event_type) + ' 수신 원문 보기'}
                  >
                    <time>{cue ? '00:' + String(cue.time).padStart(2, '0') : '—'}</time>
                    <strong>{cue?.label ?? message.event_type}</strong>
                    <span className="message-time" title={date(message.occurred_at)}>
                      {message.occurred_at ? date(message.occurred_at).slice(-8) : '확인 안 됨'}
                    </span>
                    <code>#{message.device_seq}</code>
                  </summary>
                  <pre>{JSON.stringify(message, null, 2)}</pre>
                </details>
              </li>
            );
          })}
        </ol>
        {!messages.length && <p>아직 수신된 사건 신호가 없습니다.</p>}
      </section>
    </>
  );
}
