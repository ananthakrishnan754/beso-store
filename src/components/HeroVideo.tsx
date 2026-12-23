'use client';

import { useEffect, useState, useRef } from 'react';
import { THEMES } from '@/lib/themes';
import { useVisibleMotion } from './useVisibleMotion';

const DEFAULT_BASE = '/assets/videos/hero-bg-dark-oak';
const HERO_VIDEO_BY_ID = Object.fromEntries(THEMES.map(theme => [
  theme.id, theme.heroVideo?.replace(/\.(webm|mp4)$/i, '') || DEFAULT_BASE,
]));
const POSTER_BASES = new Set(['hero-bg-dark-oak', 'hero-bg', 'hero-bg-oak', 'hero-bg-ivory']);

export default function HeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [base, setBase] = useState(DEFAULT_BASE);
  const canPlay = useVisibleMotion(videoRef);
  const filename = base.split('/').pop() || 'hero-bg-dark-oak';
  const poster = '/assets/videos/' + (POSTER_BASES.has(filename) ? filename : 'hero-bg-dark-oak') + '-poster.webp';

  useEffect(() => {
    const sync = () => {
      const theme = document.documentElement.getAttribute('data-theme') || '';
      setBase(HERO_VIDEO_BY_ID[theme] || DEFAULT_BASE);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    videoRef.current?.load();
  }, [base]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (canPlay) video.play().catch(() => {});
    else video.pause();
    return () => video.pause();
  }, [base, canPlay]);

  return (
    <video
      ref={videoRef}
      loop
      muted
      playsInline
      preload="none"
      poster={poster}
      className="w-full h-full object-cover"
      onError={() => { if (base !== DEFAULT_BASE) setBase(DEFAULT_BASE); }}
    >
      <source key={base + '.webm'} src={base + '.webm'} type="video/webm" />
      <source key={base + '.mp4'} src={base + '.mp4'} type="video/mp4" />
    </video>
  );
}
