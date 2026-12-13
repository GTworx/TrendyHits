import { useCallback, useEffect, useRef, useState } from 'react';

export interface PreviewItem {
  id: string;
  url: string;
}

/**
 * One shared <audio> for the whole page: starting a preview stops the previous one.
 * `playAll` plays a queue of previews back to back; playing a single track cancels the queue.
 */
export function usePreviewPlayer(onError: () => void) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<PreviewItem[]>([]);
  const indexRef = useRef(-1);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [queueActive, setQueueActive] = useState(false);

  const stopQueue = useCallback(() => {
    queueRef.current = [];
    indexRef.current = -1;
    setQueueActive(false);
  }, []);

  const start = useCallback((item: PreviewItem, onFail: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.src = item.url;
    setProgress(0);
    setPlayingId(item.id);
    audio.play().catch(onFail);
  }, []);

  // Advance the queue; skips previews that fail to play.
  const playQueueAt = useCallback(
    (i: number, failures = 0) => {
      const queue = queueRef.current;
      if (i >= queue.length || failures >= 3) {
        if (failures >= 3) onErrorRef.current();
        stopQueue();
        setPlayingId(null);
        setProgress(0);
        return;
      }
      indexRef.current = i;
      start(queue[i], () => {
        if (indexRef.current === i) playQueueAt(i + 1, failures + 1);
      });
    },
    [start, stopQueue],
  );

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;
    const onTime = () => setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    const onEnd = () => {
      if (indexRef.current >= 0) {
        playQueueAt(indexRef.current + 1);
        return;
      }
      setPlayingId(null);
      setProgress(0);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
    };
  }, [playQueueAt]);

  const toggle = useCallback(
    (id: string, url: string) => {
      const audio = audioRef.current;
      if (!audio) return;
      stopQueue();
      if (playingId === id) {
        audio.pause();
        setPlayingId(null);
        return;
      }
      start({ id, url }, () => {
        setPlayingId(null);
        onErrorRef.current();
      });
    },
    [playingId, start, stopQueue],
  );

  /** Start playing every preview in order, or stop if a queue is already playing. */
  const toggleAll = useCallback(
    (items: PreviewItem[]) => {
      if (queueActive) {
        audioRef.current?.pause();
        stopQueue();
        setPlayingId(null);
        setProgress(0);
        return;
      }
      if (!items.length) return;
      queueRef.current = items;
      setQueueActive(true);
      playQueueAt(0);
    },
    [queueActive, playQueueAt, stopQueue],
  );

  return { playingId, progress, toggle, toggleAll, queueActive };
}
