import { useCallback, useEffect, useRef, useState } from 'react';

export interface PreviewItem {
  id: string;
  url: string;
}

const REPEAT_KEY = 'trendyhits.repeat';
const MAX_SKIPS = 3;

function readRepeat() {
  try {
    return localStorage.getItem(REPEAT_KEY) === '1';
  } catch {
    return false;
  }
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

/**
 * One shared <audio> for the whole page: starting a preview stops the previous one.
 * - `toggleList` plays a list's previews back to back ("Play all"); pressing it again pauses, then resumes
 *   from the same song and position.
 * - `toggleTrack` plays/pauses one preview; pausing keeps the position. Inside a playing list it jumps there.
 * - With `repeat` on, a list starts over from the first song when it ends.
 */
export function usePreviewPlayer(onError: () => void) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<PreviewItem[]>([]);
  const indexRef = useRef(-1);
  const queueKeyRef = useRef<string | null>(null);
  const currentIdRef = useRef<string | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const [currentId, setCurrentIdState] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [queueKey, setQueueKeyState] = useState<string | null>(null);
  const [repeat, setRepeatState] = useState(readRepeat);
  const repeatRef = useRef(repeat);

  const setCurrentId = (id: string | null) => {
    currentIdRef.current = id;
    setCurrentIdState(id);
  };
  const setQueueKey = (key: string | null) => {
    queueKeyRef.current = key;
    setQueueKeyState(key);
  };

  const reset = useCallback(() => {
    queueRef.current = [];
    indexRef.current = -1;
    setQueueKey(null);
    setCurrentId(null);
    setProgress(0);
  }, []);

  const load = useCallback((item: PreviewItem, onFail: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.src = item.url;
    setCurrentId(item.id);
    setProgress(0);
    audio.play().catch((e) => {
      if (!isAbort(e) && currentIdRef.current === item.id) onFail();
    });
  }, []);

  // Plays queue item i; previews that fail are skipped, and the list stops after a few failures in a row.
  const playQueueAt = useCallback(
    (i: number, skips = 0) => {
      const queue = queueRef.current;
      if (i >= queue.length) {
        if (!repeatRef.current || !queue.length) return reset();
        i = 0;
      }
      if (skips >= Math.min(MAX_SKIPS, queue.length)) {
        onErrorRef.current();
        return reset();
      }
      indexRef.current = i;
      load(queue[i], () => playQueueAt(i + 1, skips + 1));
    },
    [load, reset],
  );

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;
    const onTime = () => setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnd = () => {
      if (indexRef.current >= 0) playQueueAt(indexRef.current + 1);
      else reset();
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnd);
    };
  }, [playQueueAt, reset]);

  /** Resume or pause whatever is loaded, keeping the position. */
  const playPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentIdRef.current) return;
    if (audio.paused) {
      audio.play().catch((e) => {
        if (!isAbort(e)) onErrorRef.current();
      });
    } else {
      audio.pause();
    }
  }, []);

  const toggleTrack = useCallback(
    (item: PreviewItem, listKey: string) => {
      if (currentIdRef.current === item.id) return playPause();
      if (queueKeyRef.current === listKey) {
        const idx = queueRef.current.findIndex((q) => q.id === item.id);
        if (idx >= 0) return playQueueAt(idx);
      }
      // A single preview outside the playing list
      queueRef.current = [];
      indexRef.current = -1;
      setQueueKey(null);
      load(item, () => {
        reset();
        onErrorRef.current();
      });
    },
    [load, playPause, playQueueAt, reset],
  );

  const toggleList = useCallback(
    (listKey: string, items: PreviewItem[]) => {
      if (queueKeyRef.current === listKey && currentIdRef.current) return playPause();
      if (!items.length) return;
      queueRef.current = items;
      setQueueKey(listKey);
      // A song from this list is already loaded: carry on from it instead of starting over.
      const idx = items.findIndex((q) => q.id === currentIdRef.current);
      if (idx >= 0) {
        indexRef.current = idx;
        if (audioRef.current?.paused) playPause();
        return;
      }
      playQueueAt(0);
    },
    [playPause, playQueueAt],
  );

  const setRepeat = useCallback((on: boolean) => {
    repeatRef.current = on;
    setRepeatState(on);
    try {
      localStorage.setItem(REPEAT_KEY, on ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
  }, []);

  return { currentId, isPlaying, progress, queueKey, repeat, setRepeat, toggleTrack, toggleList };
}
