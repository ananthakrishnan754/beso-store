'use client';

import { useEffect, useState, type RefObject } from 'react';

export function useVisibleMotion(ref: RefObject<HTMLElement>, allowReducedMotion = false) {
  const [canPlay, setCanPlay] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const update = () => setCanPlay(visible && !document.hidden && (allowReducedMotion || !motion.matches));
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.12;
      update();
    }, { threshold: 0.12, rootMargin: '-96px 0px 0px 0px' });

    observer.observe(ref.current);
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      motion.removeEventListener('change', update);
    };
  }, [ref, allowReducedMotion]);

  return canPlay;
}
