import { useEffect, useRef, useState } from 'react';
import { ReportedZone } from './ReportedZone';
import L from 'leaflet';
import type { FeatureCollection } from 'geojson';
import 'leaflet/dist/leaflet.css';
import boundaries from './assets/districts.json';
import cameras from './assets/demo-cameras.json';
import { dwell, stages, type Scenario } from './model';

const districts = boundaries.features
  .map((f) => f.properties.name)
  .sort((a, b) => a.localeCompare(b, 'ko'));
type Camera = (typeof cameras)[number];
const site = cameras[0];
function coords(c: Camera): L.LatLngTuple {
  return [c.position[0], c.position[1]];
}
function count(name: string) {
  return cameras.filter((c) => !name || c.district === name).reduce((sum, c) => sum + c.count, 0);
}
export function DistrictMap({
  scene,
  open,
  visible,
}: {
  scene: Scenario['scene'];
  open: () => void;
  visible: boolean;
}) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null);
  const [district, setDistrict] = useState(''),
    [camera, setCamera] = useState<Camera | null>(null);
  const [tileFailure, setTileFailure] = useState(false);
  const notice = scene.stage !== 'idle' && scene.stage !== 'departed';
  const onOpen = useRef(open);
  useEffect(() => {
    onOpen.current = open;
  }, [open]);
  function selectDistrict(name: string) {
    setDistrict(name);
    setCamera(null);
  }
  useEffect(() => {
    if (!container.current) return;
    const m = L.map(container.current, { scrollWheelZoom: false, minZoom: 9, maxZoom: 18 });
    map.current = m;
    m.attributionControl.setPrefix(false);
    m.attributionControl.addAttribution(
      '<a href="https://github.com/southkorea/southkorea-maps/tree/master/kostat/2013">구 경계 · 통계청 2013</a>',
    );
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(m);
    const timer = window.setTimeout(() => setTileFailure(true), 4500);
    tiles.on('tileload', () => {
      clearTimeout(timer);
      setTileFailure(false);
    });
    const observer = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    observer.observe(container.current);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      tiles.off('tileload');
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    if (visible) map.current?.invalidateSize({ pan: false });
  }, [visible]);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const group = L.layerGroup().addTo(m);
    for (const feature of boundaries.features) {
      const name = feature.properties.name,
        selected = district === name;
      const layer = L.geoJSON(
        { type: 'FeatureCollection', features: [feature] } as FeatureCollection,
        {
          style: {
            color: selected ? '#9de6d6' : '#709697',
            weight: selected ? 2.5 : 1.25,
            fillColor: '#43bdac',
            fillOpacity: selected ? 0.14 : 0.06,
          },
        },
      ).addTo(group);
      layer.on('click', () => selectDistrict(name));
      if (!district) {
        L.marker(layer.getBounds().getCenter(), {
          title: name,
          icon: L.divIcon({
            className:
              'district-map-label' + (name === site.district && notice ? ' has-detection' : ''),
            html: '<span>' + name + '</span><b>' + count(name) + '대</b>',
            iconSize: [60, 30],
          }),
        })
          .addTo(group)
          .on('click', () => selectDistrict(name));
      }
    }
    for (const c of cameras.filter((c) => c.district === district)) {
      L.marker(coords(c), {
        title: c.name + ' CCTV 선택',
        icon: L.divIcon({
          className:
            'map-camera ' +
            (c === site && notice ? 'detected' : 'neutral') +
            (camera === c ? ' selected' : ''),
          html: String(c.count),
          iconSize: [34, 34],
        }),
      })
        .addTo(group)
        .on('click', () => {
          setCamera(c);
          if (c === site && notice) onOpen.current();
        });
    }
    return () => {
      group.remove();
    };
  }, [district, notice, camera]);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const features = boundaries.features.filter((f) => !district || f.properties.name === district);
    m.fitBounds(
      L.geoJSON({ type: 'FeatureCollection', features } as FeatureCollection).getBounds(),
      { padding: [16, 16], maxZoom: 14, animate: false },
    );
  }, [district]);
  const listed = district ? cameras.filter((c) => c.district === district) : [site];
  return (
    <section className="view active" aria-label="자치구 관리 현황">
      <div className="pagehead">
        <div>
          <h1>자치구 관리 현황</h1>
          <p className="prototype-note">심야 관제 시연 · 예시 CCTV 위치와 대수</p>
        </div>
        <div className="map-tools">
          <label htmlFor="district-select">자치구</label>
          <select
            id="district-select"
            value={district}
            onChange={(e) => selectDistrict(e.target.value)}
          >
            <option value="">서울 전체</option>
            {districts.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <button
            className="btn ghost"
            onClick={() => {
              selectDistrict('');
              if (!district)
                map.current?.fitBounds(L.geoJSON(boundaries as FeatureCollection).getBounds(), {
                  padding: [16, 16],
                });
            }}
          >
            전체 지도
          </button>
        </div>
      </div>
      <ReportedZone />
      <div className="map-layout district-layout">
        <section className="panel map-panel" aria-label="CCTV 지도">
          <div id="district-map" ref={container} />
          {tileFailure && (
            <p className="map-notice" role="status">
              도로 지도를 불러오지 못했습니다. 자치구 경계와 목록을 이용하세요.
            </p>
          )}
        </section>
        <aside className="panel district-panel">
          <div className="district-summary">
            <h2>{district || '서울 전체'}</h2>
            <p className="night-hours">심야 운영 · 22:00~06:00</p>
            <dl>
              <dt>등록 CCTV</dt>
              <dd>{count(district)}대</dd>
            </dl>
          </div>
          {notice && listed.includes(site) && (
            <section className="district-list-section">
              <h3>확인 필요 · 1건</h3>
              <button
                className="priority-card"
                onClick={() => {
                  setDistrict(site.district);
                  setCamera(site);
                  open();
                }}
              >
                <strong>{site.name}</strong>
                <span>{dwell(scene.seconds)}</span>
                <span className="status-pill detected">{stages[scene.stage].status}</span>
                <span>현장 보기 →</span>
              </button>
            </section>
          )}
          {listed.some((c) => !notice || c !== site) && (
            <section className="district-list-section">
              <h3>CCTV 목록</h3>
              {listed
                .filter((c) => !notice || c !== site)
                .map((c) => (
                  <button
                    className="camera-row"
                    aria-pressed={camera === c}
                    key={c.id}
                    onClick={() => {
                      setCamera(c);
                      map.current?.setView(coords(c), 15);
                    }}
                  >
                    <strong>{c.name}</strong>
                    <small>{c.count}대</small>
                  </button>
                ))}
            </section>
          )}
          {camera && (
            <section id="camera-detail">
              <h3>
                {camera.name} · {camera.id}
              </h3>
              <p>{camera.address}</p>
              {camera === site && (
                <button className="btn primary full" onClick={open}>
                  현장 관제 열기
                </button>
              )}
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}
