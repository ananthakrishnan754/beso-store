'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useVisibleMotion } from './useVisibleMotion';

const MILESTONES = [
  {
    year: '2019',
    title: 'BESO founded',
    desc: 'BESO began in Hyderabad in 2019.',
  },
  {
    year: '2021',
    title: 'Office seating',
    desc: 'The furniture collection expanded to include office seating.',
  },
  {
    year: '2022',
    title: 'Height-adjustable desks',
    desc: 'The FlexRise range introduced height-adjustable desks.',
  },
  {
    year: '2023',
    title: 'Abids showroom',
    desc: 'Customers can explore furniture in person at the Abids showroom.',
  },
  {
    year: 'Today',
    title: 'BESO today',
    desc: 'BESO offers office and home furniture with a showroom and warehouse in Hyderabad.',
  },
];

export function AboutView() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playPreference, setPlayPreference] = useState<boolean | null>(null);
  const canPlay = useVisibleMotion(videoRef, playPreference === true);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (canPlay && playPreference !== false) video.play().catch(() => {});
    else video.pause();
    return () => video.pause();
  }, [canPlay, playPreference]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    setPlayPreference(!isPlaying);
    if (isPlaying) video.pause();
    else video.play().catch(() => {});
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  return (
    <div className="text-ink min-h-screen font-['Inter',sans-serif]">
      {/* ─── Architectural Orange Ambient Glows ─── */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-40"
        style={{
          background:
            'radial-gradient(circle at 12% 15%, rgb(var(--accent-rgb) / 0.16), transparent 45%), radial-gradient(circle at 88% 75%, rgb(var(--accent-2-rgb) / 0.12), transparent 50%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 md:px-10 lg:px-12 py-10 sm:py-16 space-y-16 sm:space-y-24">
        {/* ─── 1. Hero Section (Quiet Editorial Entry in Poppins & Inter) ─── */}
        <section className="space-y-4 max-w-4xl">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-accent shadow-[0_0_10px_#FF5500] animate-pulse" />
            <span className="text-xs font-['Poppins',sans-serif] font-bold text-accent tracking-[0.25em] uppercase">
              About us
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-[4.2rem] font-['Poppins',sans-serif] font-extrabold text-ink tracking-tight leading-[1.08]">
            Furniture for everyday<br />
            <span className="text-accent drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)]">
              work and living
            </span>
          </h1>
        </section>

        {/* ─── 2. Flagship Experience Centre & Video Walkthrough ─── */}
        <section className="rounded-[2.2rem] sm:rounded-[2.8rem] border border-white/85 dark:border-white/15 bg-gradient-to-br from-white/85 via-white/65 to-[#FFF7EC]/50 dark:from-surface-2/90 dark:via-surfaceSubtle/85 dark:to-app/90 backdrop-blur-2xl p-6 sm:p-10 md:p-12 shadow-[0_28px_80px_rgba(79,49,20,0.13),_inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.6),_inset_0_1px_0_rgba(255,255,255,0.12)] space-y-8 relative overflow-hidden">
          {/* Specular glass reflection */}
          <div
            className="absolute inset-0 pointer-events-none rounded-[2.8rem]"
            style={{
              background:
                'radial-gradient(ellipse at 8% 8%, rgba(255,255,255,0.7), transparent 48%), radial-gradient(ellipse at 92% 92%, rgb(var(--accent-rgb) / 0.12), transparent 45%)',
            }}
          />

          <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="text-xs font-['Poppins',sans-serif] font-bold text-accent uppercase tracking-widest block mb-1">
                Showroom tour
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-['Poppins',sans-serif] font-bold text-ink tracking-tight">
                Visit the BESO showroom
              </h2>
              <p className="text-xs sm:text-sm font-['Inter',sans-serif] text-ink/75 mt-1.5 max-w-2xl leading-relaxed">
                See our showroom in Abids, Hyderabad, and explore our furniture in person.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto shrink-0 flex-wrap">
              <a
                href="https://maps.app.goo.gl/SvXdqnLb9Jdx9hBx8"
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 rounded-full bg-accent hover:bg-[rgb(var(--accent-hover-rgb))] text-white dark:bg-ink dark:hover:bg-ink/90 dark:text-app dark:shadow-none text-xs font-['Poppins',sans-serif] font-bold uppercase tracking-wider hover:translate-y-[-2px] shadow-[0_10px_25px_rgba(255,85,0,0.35)] transition-all active:scale-95"
              >
                Get Directions ↗
              </a>
              <Link
                href="/contact?intent=consultation#contact-form"
                className="px-6 py-3 rounded-full bg-white/70 dark:bg-white/10 backdrop-blur-md border border-white/80 dark:border-white/20 text-xs font-['Poppins',sans-serif] font-semibold text-ink hover:text-accent hover:border-accent/40 transition-all shadow-sm active:scale-95"
              >
                Book Consultation
              </Link>
            </div>
          </div>

          {/* High-Definition Real Showroom Video Loop with Controls */}
          <div className="relative z-10 aspect-video w-full rounded-[1.8rem] sm:rounded-[2.2rem] overflow-hidden shadow-2xl border border-white/80 dark:border-white/20 bg-black group">
            <video
              ref={videoRef}
              src="/assets/videos/showroom-tour-1.mp4"
              className="w-full h-full object-cover"
              preload="none"
              poster="/assets/images/editorial-workspace.jpg"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              loop
              muted
              playsInline
            />

            {/* Ambient vignette */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

            {/* Video Overlay Top Badge */}
            <div className="absolute top-4 left-4 z-20 flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-xl border border-white/20 text-white/95 text-[11px] font-['Inter',sans-serif] font-medium tracking-wide shadow-lg">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse shadow-[0_0_10px_#FF5500]" />
              <span>Showroom tour · Abids, Hyderabad</span>
            </div>

            {/* Video Controls Pill */}
            <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-xl border border-white/25 text-white flex items-center justify-center hover:bg-black/75 hover:scale-105 active:scale-95 transition-all shadow-md"
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
              >
                {isPlaying ? (
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5 fill-current ml-0.5" viewBox="0 0 24 24">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-xl border border-white/25 text-white flex items-center justify-center hover:bg-black/75 hover:scale-105 active:scale-95 transition-all shadow-md"
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              >
                {isMuted ? (
                  <svg className="w-3.5 h-3.5 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Showroom Specs Row */}
          <div className="relative z-10 grid sm:grid-cols-3 gap-4 pt-4 border-t border-white/60 dark:border-white/10 text-xs text-ink/75">
            <div className="p-4 rounded-2xl bg-white/60 dark:bg-surface/70 border border-white/80 dark:border-white/15 backdrop-blur-xl shadow-sm transition-all hover:bg-white/80 dark:hover:bg-surface-2/80 hover:border-accent/30">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-['Poppins',sans-serif] font-bold text-ink text-sm">Try the furniture</span>
                <span className="font-['Poppins',sans-serif] text-[11px] text-accent font-bold tracking-wider">01</span>
              </div>
              <span className="font-['Inter',sans-serif] text-ink/70 leading-relaxed">Compare chairs, desks and finishes in person.</span>
            </div>
            <div className="p-4 rounded-2xl bg-white/60 dark:bg-surface/70 border border-white/80 dark:border-white/15 backdrop-blur-xl shadow-sm transition-all hover:bg-white/80 dark:hover:bg-surface-2/80 hover:border-accent/30">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-['Poppins',sans-serif] font-bold text-ink text-sm">Workspace consultation</span>
                <span className="font-['Poppins',sans-serif] text-[11px] text-accent font-bold tracking-wider">02</span>
              </div>
              <span className="font-['Inter',sans-serif] text-ink/70 leading-relaxed">Speak with our team about your workspace and furniture requirements.</span>
            </div>
            <div className="p-4 rounded-2xl bg-white/60 dark:bg-surface/70 border border-white/80 dark:border-white/15 backdrop-blur-xl shadow-sm transition-all hover:bg-white/80 dark:hover:bg-surface-2/80 hover:border-accent/30">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-['Poppins',sans-serif] font-bold text-ink text-sm">Delivery</span>
                <span className="font-['Poppins',sans-serif] text-[11px] text-accent font-bold tracking-wider">03</span>
              </div>
              <span className="font-['Inter',sans-serif] text-ink/70 leading-relaxed">Orders are supported by our Hyderabad warehouse.</span>
            </div>
          </div>
        </section>

        {/* ─── 3. Interactive Since-2019 Milestones Timeline ─── */}
        <section className="rounded-[2.5rem] border border-white/85 dark:border-white/15 bg-gradient-to-br from-white/80 via-white/60 to-[#FFF7EC]/50 dark:from-surface-2/90 dark:via-surfaceSubtle/85 dark:to-app/90 backdrop-blur-2xl p-6 sm:p-10 md:p-12 shadow-[0_28px_80px_rgba(79,49,20,0.12),_inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.6),_inset_0_1px_0_rgba(255,255,255,0.12)] space-y-8 relative overflow-hidden">
          <div
            className="absolute -top-24 -left-24 w-72 h-72 pointer-events-none rounded-full blur-3xl opacity-20"
            style={{ background: 'radial-gradient(circle, rgb(var(--accent-rgb)), transparent 70%)' }}
          />

          <div className="relative z-10">
            <span className="text-xs font-['Poppins',sans-serif] font-bold text-accent uppercase tracking-widest block mb-1">
              Building Since 2019
            </span>
            <h2 className="text-2xl sm:text-4xl font-['Poppins',sans-serif] font-bold text-ink tracking-tight">
              Our story
            </h2>
          </div>

          <div className="grid md:grid-cols-5 gap-4 relative z-10">
            {MILESTONES.map((m) => (
              <div
                key={m.year}
                className="p-5 rounded-2xl border border-white/80 dark:border-white/15 bg-white/70 dark:bg-surface/75 backdrop-blur-xl shadow-[0_16px_36px_rgba(0,0,0,0.06),_inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_16px_36px_rgba(0,0,0,0.4),_inset_0_1px_0_rgba(255,255,255,0.1)] space-y-2.5 relative transition-all duration-300 hover:-translate-y-1 hover:border-accent/50 hover:shadow-[0_16px_36px_rgba(255,85,0,0.15)] group"
              >
                <div className="text-2xl sm:text-3xl font-['Poppins',sans-serif] font-extrabold text-accent tracking-tight group-hover:scale-105 transition-transform">
                  {m.year}
                </div>
                <h4 className="font-['Poppins',sans-serif] font-bold text-xs sm:text-sm text-ink leading-snug">
                  {m.title}
                </h4>
                <p className="font-['Inter',sans-serif] text-[11px] text-ink/70 leading-relaxed">
                  {m.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ─── 4. Craftsman Manifesto Banner ─── */}
        <section className="rounded-[2.2rem] bg-gradient-to-r from-[#20150D] via-[#170E08] to-[#0E0805] text-[#FAF5EC] p-8 sm:p-12 md:p-16 border border-white/15 shadow-2xl relative overflow-hidden">
          <div
            className="absolute top-0 right-0 w-[450px] h-[450px] pointer-events-none"
            style={{
              background: 'radial-gradient(circle at 100% 0%, rgb(var(--accent-rgb) / 0.22), transparent 70%)',
            }}
          />

          <div className="relative z-10 max-w-3xl space-y-6">
            <span className="text-5xl text-[#C27526] font-serif leading-none block select-none">
              “
            </span>
            <blockquote className="text-xl sm:text-2xl md:text-3xl font-serif font-normal italic leading-snug text-white/95">
              Choose furniture that fits your space, your work and your everyday needs.
            </blockquote>
            <div className="pt-2">
              <div className="font-['Poppins',sans-serif] font-extrabold text-sm tracking-wider uppercase text-white">
                BESO Furniture
              </div>
              <div className="font-['Inter',sans-serif] text-xs text-white/60 mt-0.5">
                Abids, Hyderabad
              </div>
            </div>
          </div>
        </section>

        {/* ─── 5. CTA: Explore Shop or Consult ─── */}
        <section className="text-center py-6 sm:py-10 space-y-4">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-['Poppins',sans-serif] font-bold text-ink tracking-tight">
            Find furniture for your workspace
          </h2>
          <p className="text-sm font-['Inter',sans-serif] text-ink/70 max-w-xl mx-auto leading-relaxed">
            Browse our full flagship line of BIFMA certified executive chairs and height-adjustable desks or consult with our Hyderabad studio.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
            <Link
              href="/products"
              className="px-8 py-3.5 rounded-full bg-accent hover:bg-[rgb(var(--accent-hover-rgb))] text-white dark:bg-ink dark:hover:bg-ink/90 dark:text-app dark:shadow-none text-xs font-['Poppins',sans-serif] font-bold uppercase tracking-widest shadow-[0_12px_28px_rgba(255,85,0,0.35)] hover:scale-105 active:scale-95 transition-all"
            >
              Explore Shop →
            </Link>
            <Link
              href="/contact?intent=consultation#contact-form"
              className="px-8 py-3.5 rounded-full bg-white/70 dark:bg-white/10 backdrop-blur-md border border-white/80 dark:border-white/20 text-xs font-['Poppins',sans-serif] font-semibold text-ink hover:text-accent hover:border-accent/40 active:scale-95 transition-all shadow-sm"
            >
              Consult an Ergonomist ↗
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
