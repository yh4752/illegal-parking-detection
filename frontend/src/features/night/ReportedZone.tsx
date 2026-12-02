import { Link } from 'react-router-dom';
import { date, demoZone, states } from '../../components/labels';
import { ErrorNotice } from '../../components/Feedback';
import { api } from '../../api/client';
import { useQuery } from '../../api/useQuery';

export function ReportedZone() {
  const {
    data: view,
    loading,
    error,
    refresh,
  } = useQuery(demoZone, (signal) => api.zone(demoZone, signal), 15000);
  const snapshot = view?.snapshot;
  const state = snapshot?.incident_state
    ? states[snapshot.incident_state]
    : snapshot
      ? '진행 중인 사건 없음'
      : '첫 관측 대기 중';
  const status = error ? '조회 실패' : loading ? '조회 중' : '최근 조회';
  const device = view
    ? { ONLINE: '장치 연결됨', STALE: '장치 응답 지연', OFFLINE: '장치 연결 미확인' }[
        view.connection_state
      ]
    : '';
  return (
    <section className="panel reported-zone" aria-label="서버 관측">
      <div>
        <h2>서버 관측 · {demoZone}</h2>
        <p>
          {status}
          {device && ' · ' + device}
        </p>
      </div>
      {error ? (
        <ErrorNotice error={error} retry={error.status === 403 ? undefined : refresh} />
      ) : (
        <div>
          <strong>{state}</strong>
          <p>마지막 수신 · {date(view?.received_at)}</p>
        </div>
      )}
      {snapshot?.current_event_id && !error && (
        <Link to={'/events/' + encodeURIComponent(snapshot.current_event_id)}>
          저장된 사건 상세 →
        </Link>
      )}
    </section>
  );
}
