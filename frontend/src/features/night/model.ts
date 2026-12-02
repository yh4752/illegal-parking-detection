import { useEffect, useReducer } from 'react';
import empty from './assets/empty.jpg';
import parked from './assets/parked.jpg';
import blocked from './assets/partially_occluded.jpg';

export const stages = {
  idle: {
    title: '차량 없음',
    status: '정상 관찰',
    photo: empty,
    description: '관리 구역을 관찰하고 있습니다.',
  },
  detect: {
    title: '불법 주정차 후보',
    status: '정차 관찰 중',
    photo: parked,
    description: '관리 구역 내 차량의 정차시간을 확인하고 있습니다.',
  },
  warning: {
    title: '음성 이동·위험 안내 중',
    status: '안내 중',
    photo: parked,
    description: '정차 차량에는 이동을 안내하고, 접근 차량에는 전방 정차 위험을 알립니다.',
  },
  persistent: {
    title: '차량 미이탈',
    status: '관리자 확인 필요',
    photo: parked,
    description: '접근 차량을 위한 빔프로젝터 위험 안내를 유지합니다.',
  },
  departed: {
    title: '차량 이탈 확인',
    status: '사건 종료',
    photo: empty,
    description: '차량이 관리 구역을 벗어나 두 안내를 종료했습니다.',
  },
  occluded: {
    title: '관측 장애',
    status: '관리자 확인 필요',
    photo: blocked,
    description: '카메라 시야와 영상 입력을 확인해 주세요.',
  },
};
export type Stage = keyof typeof stages;
export type Action = Stage | 'recover';
export const steps: Record<Stage, [string, Action][]> = {
  idle: [
    ['정차 차량 관찰', 'detect'],
    ['카메라 가림·입력 장애', 'occluded'],
  ],
  detect: [
    ['1분 정차 충족', 'warning'],
    ['카메라 가림·입력 장애', 'occluded'],
  ],
  warning: [
    ['차량 이탈 확인', 'departed'],
    ['차량 미이탈', 'persistent'],
    ['카메라 가림·입력 장애', 'occluded'],
  ],
  persistent: [
    ['차량 이탈 확인', 'departed'],
    ['카메라 가림·입력 장애', 'occluded'],
  ],
  departed: [['정상 관찰로 돌아가기', 'idle']],
  occluded: [['관측 복구', 'recover']],
};
export const formatTime = (t: number) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(t);
export const dwell = (s: number) =>
  [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
const categories: Record<Stage, string> = {
  occluded: '장애',
  warning: '안내',
  persistent: '조치',
  idle: '감지',
  detect: '감지',
  departed: '감지',
};
export const category = (s: Stage) => categories[s];
type Entry = { stage: Stage; at: number };
interface Scene {
  stage: Stage;
  previous: Stage;
  since: number | null;
  seconds: number;
  now: number;
  detected: number;
  history: Entry[];
}
function initial(now: number): Scene {
  return {
    stage: 'warning',
    previous: 'idle',
    since: null,
    seconds: 60,
    now,
    detected: now,
    history: [{ stage: 'warning', at: now }],
  };
}
function update(
  state: Scene,
  { action, now }: { action: Action | 'tick' | 'open'; now: number },
): Scene {
  let { since, seconds, detected } = state;
  if (since !== null) seconds = Math.max(0, Math.floor((now - since) / 1000));
  if (action === 'open')
    return {
      ...state,
      now,
      since: state.stage === 'warning' && since === null ? now - seconds * 1000 : since,
    };
  if (action === 'tick') {
    if (state.stage === 'detect' && seconds >= 60) action = 'warning';
    else if (state.stage === 'warning' && seconds >= 300) action = 'persistent';
    else return { ...state, seconds, now };
  }
  const stage = action === 'recover' ? state.previous : action;
  if (action === 'recover') {
    if (stage !== 'idle' && stage !== 'departed') since = now - seconds * 1000;
  } else if (stage === 'idle' || stage === 'detect') {
    seconds = 0;
    since = stage === 'detect' ? now : null;
    if (stage === 'detect') detected = now;
  } else if (stage === 'warning' && seconds < 60) {
    seconds = 60;
    since = now - 60000;
  }
  if (stage === 'departed' || stage === 'occluded') since = null;
  return {
    stage,
    since,
    seconds,
    now,
    detected,
    previous: stage === 'occluded' ? state.stage : state.previous,
    history:
      stage === state.stage ? state.history : [{ stage, at: now }, ...state.history].slice(0, 100),
  };
}
export function useScenario() {
  const [scene, dispatch] = useReducer(update, undefined, () => initial(Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => dispatch({ action: 'tick', now: Date.now() }), 1000);
    return () => clearInterval(timer);
  }, []);
  return { scene, choose: (action: Action | 'open') => dispatch({ action, now: Date.now() }) };
}
export type Scenario = ReturnType<typeof useScenario>;
