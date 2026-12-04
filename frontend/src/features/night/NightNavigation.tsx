import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/Auth';
import logo from './assets/brand.png';
import icons from './assets/icons.svg?no-inline';
import './night.css';
export type View = 'seoul' | 'site' | 'events';
const views: [View, string, string][] = [
  ['seoul', '자치구 관리 현황', 'map'],
  ['site', '현장 관제', 'video'],
];
function Icon({ name }: { name: string }) {
  return (
    <svg className="ico" aria-hidden="true">
      <use href={icons + '#i-' + name} />
    </svg>
  );
}
export function NightNavigation({
  view,
  navigate,
  zone,
}: {
  view: View | 'zone' | 'saved';
  navigate: (next: View) => void;
  zone: string;
}) {
  const active = view === 'events' ? 'site' : view;
  const auth = useAuth();
  const [logoutError, setLogoutError] = useState('');
  return (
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
            title={label}
            aria-label={label}
            className={'nav-btn' + (active === key ? ' active' : '')}
            aria-current={active === key ? 'page' : undefined}
            onClick={() => navigate(key)}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
        <Link
          className={'nav-btn' + (view === 'zone' ? ' active' : '')}
          aria-current={view === 'zone' ? 'page' : undefined}
          title="구역 현황"
          aria-label="구역 현황"
          to={zone}
        >
          <Icon name="grid" />
          <span>구역 현황</span>
        </Link>
        <Link
          className={'nav-btn' + (view === 'saved' ? ' active' : '')}
          aria-current={view === 'saved' ? 'page' : undefined}
          title="저장된 사건 이력"
          aria-label="저장된 사건 이력"
          to={zone + '/events'}
        >
          <Icon name="activity" />
          <span>저장된 사건 이력</span>
        </Link>
      </nav>
      <button
        className="nav-btn"
        onClick={() =>
          auth.signOut().catch(() => setLogoutError('로그아웃에 실패했습니다. 다시 시도해 주세요.'))
        }
      >
        로그아웃
      </button>
      {logoutError && <p role="alert">{logoutError}</p>}
    </aside>
  );
}
