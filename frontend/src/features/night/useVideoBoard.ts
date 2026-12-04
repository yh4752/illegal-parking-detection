import { useRef, useState } from 'react';
import { api } from '../../api/client';
import type { EventDetail } from '../../api/types';

export const videoCues = [
  { time: 9, type: 'EVENT_STARTED', label: '차량 관측 시작' },
  { time: 10, type: 'STOP_CONFIRMED', label: '정차 확인' },
  { time: 38, type: 'EVENT_CLOSED_EXIT', label: '차량 이탈 · 사건 종료' },
] as const;
const times = videoCues.map((cue) => cue.time);

export function useVideoBoard() {
  const run = useRef({ id: '', next: 0, busy: false });
  const [detail, setDetail] = useState<EventDetail>();
  const [error, setError] = useState(false);
  function restart() {
    if (run.current.next !== times.length) return;
    run.current = { id: '', next: 0, busy: false };
    setDetail(undefined);
    setError(false);
  }
  async function advance(video: HTMLVideoElement) {
    const playback = run.current;
    if (playback.busy || playback.next >= times.length || video.currentTime < times[playback.next])
      return;
    playback.busy = true;
    playback.id ||= crypto.randomUUID();
    try {
      while (playback.next < times.length && video.currentTime >= times[playback.next]) {
        const response = await fetch('/video-board/' + playback.id + '/' + times[playback.next], {
          method: 'POST',
          headers: { 'X-Playback-Cue': '1' },
          signal: AbortSignal.timeout(7000),
        });
        if (response.status !== 204) throw new Error('Board acknowledgement unavailable');
        const saved = await api.event('video-' + playback.id);
        setDetail(saved);
        playback.next++;
      }
      setError(false);
    } catch {
      video.pause();
      setError(true);
    } finally {
      playback.busy = false;
    }
  }
  return { detail, error, advance, restart };
}
