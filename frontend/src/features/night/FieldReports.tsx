import { api } from '../../api/client';
import type { EventDetail } from '../../api/types';
import { useQuery } from '../../api/useQuery';
import { ErrorNotice } from '../../components/Feedback';
import { camera, date, demoZone, duration, reasons, states } from '../../components/labels';

export function FieldReports({ detail }: { detail?: EventDetail }) {
  const { data, error, refresh } = useQuery(demoZone, (signal) => api.zone(demoZone, signal), 5000);
  const snapshot = data?.snapshot;
  const message = detail?.messages.at(-1);
  return (
    <section className="panel field-reports" aria-label="현장 수신 정보">
      <header className="panel-head">
        <h2>현장 수신 정보</h2>
        <span>한국 시각</span>
      </header>
      <div className="report-columns">
        <section>
          <h3>장치 연결</h3>
          {error ? (
            <ErrorNotice error={error} retry={error.status === 403 ? undefined : refresh} />
          ) : (
            <>
              <strong className="report-health" data-health={data?.connection_state}>
                {data
                  ? { ONLINE: '연결됨', STALE: '응답 지연', OFFLINE: '연결 미확인' }[
                      data.connection_state
                    ]
                  : '조회 중'}
              </strong>
              <dl>
                <div>
                  <dt>마지막 장치 응답</dt>
                  <dd>{date(data?.last_heartbeat_at)}</dd>
                </div>
                <div>
                  <dt>마지막 상태 수신</dt>
                  <dd>{date(data?.received_at)}</dd>
                </div>
                <div>
                  <dt>마지막 카메라 보고</dt>
                  <dd>{snapshot ? camera[snapshot.camera_health] : '첫 보고 대기'}</dd>
                </div>
              </dl>
              {!!snapshot?.reason_codes.length && (
                <p role="status">
                  확인 사유 ·{' '}
                  {snapshot.reason_codes.map((code) => reasons[code] ?? code).join(', ')}
                </p>
              )}
            </>
          )}
        </section>
        <section>
          <h3>이 시연의 마지막 사건 메시지</h3>
          {message ? (
            <>
              <strong className="report-signal">
                {message.event ? states[message.event.state] : message.event_type}
              </strong>
              <dl>
                <div>
                  <dt>장치 발생 시각</dt>
                  <dd>{date(message.occurred_at)}</dd>
                </div>
                <div>
                  <dt>연속 정차 보고</dt>
                  <dd>{duration(message.snapshot.continuous_stop_ms)}</dd>
                </div>
                <div>
                  <dt>송신 장치 · 순번</dt>
                  <dd>
                    {message.device_id} · #{message.device_seq}
                  </dd>
                </div>
              </dl>
              <details>
                <summary>수신 원문 보기</summary>
                <pre>{JSON.stringify(message, null, 2)}</pre>
              </details>
            </>
          ) : (
            <p>시연의 첫 사건 메시지를 기다리고 있어요.</p>
          )}
        </section>
      </div>
    </section>
  );
}
