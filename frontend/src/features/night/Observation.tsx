import { useEffect, useRef, useState } from 'react';
import { dwell, formatTime, stages, type Scenario, type Stage } from './model';

type Mode = 'photo' | 'clips' | 'take';
type Range = { start: string; end: string };
export function Observation({ scene, visible }: { scene: Scenario['scene']; visible: boolean }) {
  const [mode, setMode] = useState<Mode>('photo'),
    [editStage, setEditStage] = useState<Stage>('warning');
  const [files, setFiles] = useState<Partial<Record<Stage | 'take', File>>>({});
  const [ranges, setRanges] = useState<Partial<Record<Stage, Range>>>({});
  const [zoom, setZoom] = useState(1);
  const file = mode === 'clips' ? files[scene.stage] : mode === 'take' ? files.take : undefined;
  const range = ranges[scene.stage];
  const start = mode === 'take' ? (range?.start ? Number(range.start) : NaN) : 0;
  const end = mode === 'take' && range?.end ? Number(range.end) : Infinity;
  const valid = Number.isFinite(start) && start >= 0 && end > start;
  const [url, setUrl] = useState(''),
    [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    setFailed(false);
    if (!file || !valid) {
      setUrl('');
      return;
    }
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file, valid, scene.stage, start, end]);
  useEffect(() => {
    if (!visible) video.current?.pause();
  }, [visible]);
  const active = !!file && valid && !!url && !failed;
  const detected = ['detect', 'persistent', 'warning'].includes(scene.stage);
  function setFile(key: Stage | 'take', value?: File) {
    if (value) setFiles((old) => ({ ...old, [key]: value }));
  }
  function updateRange(stage: Stage, field: keyof Range, value: string) {
    setRanges((old) => ({
      ...old,
      [stage]: { start: '', end: '', ...old[stage], [field]: value },
    }));
  }
  return (
    <>
      <section className="panel camera-panel">
        <div className="panel-head">
          <h2>현장 CCTV</h2>
          <span className="night-hours">심야 운영 · 22:00~06:00</span>
        </div>
        <div className={'camera-wrap' + (active ? ' media-video' : '')} id="camera-wrap">
          <div className="camera-scroll" tabIndex={0} aria-label="현장 이미지 및 영상 이동">
            <div className="camera-scene" style={{ width: zoom * 100 + '%' }}>
              {active ? (
                <video
                  key={url}
                  id="sceneVideo"
                  ref={video}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="현재 단계 영상"
                  src={url}
                  onError={() => setFailed(true)}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (start >= v.duration || (Number.isFinite(end) && end > v.duration)) {
                      setFailed(true);
                      return;
                    }
                    v.currentTime = start;
                  }}
                  onSeeking={(e) => {
                    const v = e.currentTarget;
                    if (v.currentTime < start) v.currentTime = start;
                    else if (v.currentTime > end) v.currentTime = end;
                  }}
                  onPlay={(e) => {
                    if (e.currentTarget.currentTime >= end) e.currentTarget.currentTime = start;
                  }}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    if (v.currentTime >= end) {
                      v.pause();
                      if (v.currentTime > end) v.currentTime = end;
                    }
                  }}
                />
              ) : (
                <img
                  className="camera-img"
                  id="sceneImg"
                  alt="세종대 앞 현장 예시 사진"
                  src={stages[scene.stage].photo}
                />
              )}
              {!active && detected && (
                <div className="vehicle-detection">
                  <span>차량 감지</span>
                </div>
              )}
            </div>
          </div>
          <div className="video-top">
            <div className="video-tag">CAM 01 · 예시 자료</div>
            <dl className="time-chip">
              <div>
                <dt>현재 시간</dt>
                <dd>{formatTime(scene.now).slice(-8)}</dd>
              </div>
              <div>
                <dt>정차 시간</dt>
                <dd>{scene.stage === 'idle' ? '—' : dwell(scene.seconds)}</dd>
              </div>
            </dl>
          </div>
          {!active && scene.stage === 'occluded' && (
            <div className="video-overlay show">
              <strong>관측 장애 · 관리자 확인 필요</strong>
            </div>
          )}
          <div className="camera-zoom" aria-label="카메라 화면 배율">
            <button
              aria-label="카메라 축소"
              disabled={zoom <= 1}
              onClick={() => setZoom(zoom - 0.25)}
            >
              −
            </button>
            <output>{zoom * 100}%</output>
            <button
              aria-label="카메라 확대"
              disabled={zoom >= 3}
              onClick={() => setZoom(zoom + 0.25)}
            >
              +
            </button>
          </div>
        </div>
      </section>
      <details className="panel media-settings">
        <summary>영상 연결</summary>
        <div className="media-options">
          <label>
            영상 방식
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="photo">사진</option>
              <option value="clips">단계별 영상</option>
              <option value="take">원테이크</option>
            </select>
          </label>
          {mode === 'clips' && (
            <>
              <label>
                단계
                <select value={editStage} onChange={(e) => setEditStage(e.target.value as Stage)}>
                  {Object.entries(stages).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                영상 파일
                <input
                  key={editStage}
                  type="file"
                  accept="video/*"
                  onChange={(e) => setFile(editStage, e.target.files?.[0])}
                />
              </label>
            </>
          )}
          {mode === 'take' && (
            <>
              <label>
                원테이크 파일
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setFile('take', e.target.files?.[0])}
                />
              </label>
              <div id="media-ranges">
                {(Object.keys(stages) as Stage[]).map((s) => (
                  <fieldset key={s}>
                    <legend>{stages[s].title}</legend>
                    {(['start', 'end'] as const).map((field) => (
                      <label key={field}>
                        {field === 'start' ? '시작(초)' : '끝(초)'}
                        <input
                          type="number"
                          min="0"
                          step=".1"
                          value={ranges[s]?.[field] ?? ''}
                          onChange={(e) => updateRange(s, field, e.target.value)}
                        />
                      </label>
                    ))}
                  </fieldset>
                ))}
              </div>
            </>
          )}
          {mode !== 'photo' && (
            <p role="status">
              {failed
                ? '영상 길이와 재생 형식을 확인하세요. 예시 사진을 표시합니다.'
                : active
                  ? file?.name
                  : '현재 단계에 재생할 구간이 없어 사진을 표시합니다.'}
            </p>
          )}
        </div>
      </details>
    </>
  );
}
