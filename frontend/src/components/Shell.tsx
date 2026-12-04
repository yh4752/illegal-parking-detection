import { Outlet, useMatch, useNavigate, useParams } from 'react-router-dom';
import { NightNavigation } from '../features/night/NightNavigation';
import { demoZone } from './labels';
import styles from '../styles/Console.module.css';

export function Shell() {
  const navigate = useNavigate();
  const { zoneId } = useParams();
  const zone = '/zones/' + encodeURIComponent(zoneId || demoZone);
  const zoneOverview = useMatch('/zones/:zoneId');
  return (
    <div className="night-console">
      <a href="#main" className={styles.skip}>
        본문으로 이동
      </a>
      <div className="app">
        <NightNavigation
          view={zoneOverview ? 'zone' : 'saved'}
          navigate={(view) => navigate(view === 'seoul' ? '/night' : '/night?view=' + view)}
          zone={zone}
        />
        <main id="main" tabIndex={-1} className="workspace">
          <div className="view active">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
