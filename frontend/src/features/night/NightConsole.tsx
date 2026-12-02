import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { demoZone } from '../../components/labels';
import { useAuth } from '../auth/Auth';
import { DistrictMap } from './DistrictMap';
import { Observation } from './Observation';
import { category, dwell, formatTime, stages, steps, useScenario, type Scenario } from './model';
import logo from './assets/brand.png';
import icons from './assets/icons.svg?no-inline';
import './night.css';
type View = 'seoul' | 'site' | 'events' | 'settings';
const views: [View, string, string][] = [
  ['seoul', '자치구 관리 현황', 'map'],
  ['site', '현장 관제', 'video'],
  ['events', '시연 사건 이력', 'activity'],
  ['settings', '운영 기준', 'settings'],
];
function Icon({ name }: { name: string }) {
  return (
    <svg className="ico" aria-hidden="true">
      <use href={icons + '#i-' + name} />
    </svg>
  );
}
function Site({
  scenario,
  navigate,
  visible,
}: {
  scenario: Scenario;
  visible: boolean;
  navigate: (v: View) => void;
}) {
  const { scene, choose } = scenario,
    state = stages[scene.stage];
  const speaker =
    scene.stage === 'warning'
      ? '안내 중'
      : scene.stage === 'persistent'
        ? '안내 완료'
        : scene.stage === 'departed'
          ? '종료'
          : scene.stage === 'occluded'
            ? '확인 필요'
            : '대기';
  const beam = scene.stage === 'persistent' ? '안내 유지' : speaker;
  const facts = [
    ['정차 시간', scene.stage === 'idle' ? '—' : dwell(scene.seconds)],
    ['차량 감지 시각', scene.stage === 'idle' ? '—' : formatTime(scene.detected)],
    ...(['detect', 'warning', 'persistent'].includes(scene.stage)
      ? [['예시 번호판', '12가 0000']]
      : []),
    [
      '차량 이탈',
      scene.stage === 'departed'
        ? '이탈 확인'
        : scene.stage === 'occluded'
          ? '확인 불가'
          : scene.stage === 'idle'
            ? '—'
            : '미이탈',
    ],
    ['음성 이동 안내', speaker],
    ['빔프로젝터 위험 안내', beam],
    ['카메라', scene.stage === 'occluded' ? '관측 장애' : '정상 관찰'],
  ];
  return (
    <section className="view active" id="view-site">
      <div className="pagehead">
        <div>
          <h1>세종대 앞 · 현장 관제</h1>
          <p className="prototype-note">관측 예시 · 광진구</p>
        </div>
        <div className="head-actions">
          <button className="btn ghost" onClick={() => navigate('seoul')}>
            지도로 돌아가기
          </button>
          <button className="btn ghost" onClick={() => choose('idle')}>
            초기화
          </button>
        </div>
      </div>
      <div className="metrics">
        {[
          ['현재 현장 상태', state.status, state.description],
          [
            '차량 체류시간',
            scene.stage === 'idle' ? '—' : dwell(scene.seconds),
            '정차 감지 후 시간',
          ],
          ['빔프로젝터 위험 안내', beam, '접근 차량 운전자 대상'],
        ].map(([label, value, desc]) => (
          <div className="metric" key={label}>
            <div className="m-label">{label}</div>
            <strong>{value}</strong>
            <p>{desc}</p>
          </div>
        ))}
      </div>
      <div className="site-work">
        <div className="observation-column">
          <Observation scene={scene} visible={visible} />
        </div>
        <section className="panel site-aside">
          <h2 className="section-kicker">현재 사건</h2>
          <div className="state-title">{state.title}</div>
          <span className="status-pill">{state.status}</span>
          <p className="state-desc">{state.description}</p>
          {facts.map(([label, value]) => (
            <div className="factrow" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </section>
      </div>
      <section className="panel scenario-panel">
        <h2>시연 상태 전환</h2>
        <div className="scenario-track">
          {steps[scene.stage].map(([label, target]) => (
            <button key={target} className="scenario-btn" onClick={() => choose(target)}>
              {label} →
            </button>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>사건 타임라인</h2>
          <button className="text-btn" onClick={() => navigate('events')}>
            전체 이력 보기 →
          </button>
        </div>
        <div className="timeline-list">
          {scene.history.slice(0, 8).map((entry, i) => (
            <div key={i} className="tl-item">
              <time>{formatTime(entry.at).slice(-8)}</time>
              <span className="tl-dot" />
              <span>{stages[entry.stage].title}</span>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}
function History({ history }: { history: Scenario['scene']['history'] }) {
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('');
  const rows = history
    .map((e) => [
      formatTime(e.at),
      '세종대 앞',
      category(e.stage),
      stages[e.stage].title,
      stages[e.stage].status,
    ])
    .filter((row) => (!filter || row[2] === filter) && row.join(' ').includes(query.trim()));
  const headers = ['발생 시각', '거점', '분류', '이벤트', '처리 상태'];
  function download() {
    const csv = [headers, ...rows]
      .map((row) => row.map((x) => '"' + x.replaceAll('"', '""') + '"').join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'night-parking-demo.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="view active">
      <div className="pagehead">
        <h1>시연 사건 이력</h1>
        <button className="btn ghost" onClick={download}>
          CSV 내보내기
        </button>
      </div>
      <div className="panel table-panel">
        <div className="table-tools">
          <input
            aria-label="사건 검색"
            placeholder="사건 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="이벤트 유형"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">전체 이벤트</option>
            {['감지', '안내', '조치', '장애'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <table className="records">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((x, j) => (
                  <td key={j}>{x}</td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={5}>조건에 맞는 이력이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export default function NightConsole() {
  const scenario = useScenario(),
    auth = useAuth(),
    [view, setView] = useState<View>('seoul'),
    [logoutError, setLogoutError] = useState('');
  const content = useRef<HTMLElement>(null);
  function navigate(next: View) {
    if (next === 'site') scenario.choose('open');
    setView(next);
  }
  useEffect(() => {
    content.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [view]);
  const zone = '/zones/' + encodeURIComponent(demoZone);
  return (
    <div className="night-console">
      <div className="app">
        <aside className="side">
          <button aria-label="서울 전체 지도" className="brand" onClick={() => navigate('seoul')}>
            <span className="brand-logo">
              <img src={logo} alt="Night Parking Alert" />
            </span>
          </button>
          <nav className="nav-list" aria-label="주 메뉴">
            {views.map(([key, label, icon]) => (
              <button
                key={key}
                aria-label={label}
                className={'nav-btn' + (view === key ? ' active' : '')}
                aria-current={view === key ? 'page' : undefined}
                onClick={() => navigate(key)}
              >
                <Icon name={icon} />
                <span>{label}</span>
              </button>
            ))}
            <Link className="nav-btn" aria-label="구역 현황" to={zone}>
              <Icon name="grid" />
              <span>구역 현황</span>
            </Link>
            <Link className="nav-btn" aria-label="저장된 사건 이력" to={zone + '/events'}>
              <Icon name="activity" />
              <span>저장된 사건 이력</span>
            </Link>
          </nav>
          <button
            className="nav-btn"
            onClick={() =>
              auth
                .signOut()
                .catch(() => setLogoutError('로그아웃에 실패했습니다. 다시 시도해 주세요.'))
            }
          >
            로그아웃
          </button>
        </aside>
        <main id="main" ref={content} tabIndex={-1} className="workspace">
          {logoutError && <p role="alert">{logoutError}</p>}
          <div hidden={view !== 'seoul'}>
            <DistrictMap
              scene={scenario.scene}
              visible={view === 'seoul'}
              open={() => navigate('site')}
            />
          </div>
          <div hidden={view !== 'site'}>
            <Site scenario={scenario} navigate={navigate} visible={view === 'site'} />
          </div>
          {view === 'events' && <History history={scenario.scene.history} />}
          {view === 'settings' && (
            <section className="view active">
              <div className="pagehead">
                <h1>시연 운영 기준</h1>
              </div>
              <div className="setting-grid">
                {[
                  ['심야 운영 시간', '22:00~06:00'],
                  ['안내 시작 기준', '1분 연속 정차'],
                  ['미이탈 기준', '5분 연속 정차'],
                  [
                    '현장 안내',
                    '음성으로 이동을 요청하고 빔프로젝터로 접근 차량에 위험을 알립니다.',
                  ],
                ].map(([k, v]) => (
                  <section className="panel setting-box" key={k}>
                    <h3>{k}</h3>
                    <p>{v}</p>
                  </section>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
