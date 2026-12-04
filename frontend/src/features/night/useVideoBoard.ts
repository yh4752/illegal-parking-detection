import { useEffect, useRef, useState, type RefObject } from 'react';
import { api } from '../../api/client';
import type { EventDetail } from '../../api/types';

export const videoCues = [
  { time: 9, type: 'EVENT_STARTED', label: '차량 관측 시작' },
  { time: 10, type: 'STOP_CONFIRMED', label: '정차 확인' },
  { time: 38, type: 'EVENT_CLOSED_EXIT', label: '차량 이탈 · 사건 종료' },
] as const;

type Session = { run: string | null; position: number; confirmed: number; playing: boolean };

export function useVideoBoard(enabled: boolean, video: RefObject<HTMLVideoElement | null>) {
  const [detail, setDetail] = useState<EventDetail>();
  const [current, setCurrent] = useState<Session>();
  const [error, setError] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const start = useRef<() => void>(() => {});
  useEffect(() => {
    if (!enabled) return;
    let disposed = false,
      timer: ReturnType<typeof setTimeout>,
      busy = false,
      requested = false;
    let last: Session | undefined;
    let savedKey = '';
    let autoplayBlocked = false;
    async function sync() {
      if (busy || disposed) return;
      busy = true;
      clearTimeout(timer);
      const command = requested && last && !last.playing;
      requested = false;
      try {
        const response = await fetch('/video-board/' + (command ? 'start' : 'session'), {
          method: 'POST',
          headers: { 'X-Playback-Cue': '1', 'X-Previous-Run': last?.run ?? '' },
          signal: AbortSignal.timeout(7500),
        });
        if (!response.ok) throw new Error('session');
        const next: Session = await response.json();
        if (disposed) return;
        if (last?.run !== next.run) setDetail(undefined);
        last = next;
        setCurrent(next);
        const el = video.current;
        if (el && el.readyState >= 1) {
          const target = Math.min(next.position, el.duration);
          if (!el.seeking && Math.abs(el.currentTime - target) > 0.45) el.currentTime = target;
          if (next.playing && !el.ended && el.paused && !autoplayBlocked) {
            void el.play().catch((reason: unknown) => {
              if (
                !disposed &&
                reason instanceof DOMException &&
                reason.name === 'NotAllowedError'
              ) {
                autoplayBlocked = true;
                setBlocked(true);
              }
            });
          } else if (!next.playing) el.pause();
        }
        const key = next.run + '-' + next.confirmed;
        if (next.confirmed && savedKey !== key) {
          const saved = await api.event('video-' + next.run);
          if (disposed) return;
          setDetail(saved);
          savedKey = key;
        }
        setError(false);
      } catch {
        if (!disposed) setError(true);
      } finally {
        busy = false;
        if (!disposed) timer = setTimeout(sync, requested ? 0 : 400);
      }
    }
    start.current = () => {
      if (autoplayBlocked && video.current) {
        autoplayBlocked = false;
        setBlocked(false);
        void video.current.play().catch(() => {
          autoplayBlocked = true;
          setBlocked(true);
        });
      }
      requested = true;
      void sync();
    };
    void sync();
    return () => {
      disposed = true;
      clearTimeout(timer);
      start.current = () => {};
    };
  }, [enabled, video]);
  return { detail, error, current, blocked, start: () => start.current() };
}
