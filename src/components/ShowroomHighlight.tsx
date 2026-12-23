'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useVisibleMotion } from './useVisibleMotion';

export function ShowroomHighlight() {
  const [activeClip, setActiveClip] = useState<'A' | 'B'>('A');
  const videoRefA = useRef<HTMLVideoElement>(null);
  const videoRefB = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canPlay = useVisibleMotion(stageRef);

  useEffect(() => {
    const current = activeClip === 'A' ? videoRefA.current : videoRefB.current;
    const previous = activeClip === 'A' ? videoRefB.current : videoRefA.current;
    if (!canPlay) {
      current?.pause();
      previous?.pause();
      return;
    }
    current?.play().catch(() => {});
    const pausePrevious = window.setTimeout(() => previous?.pause(), 400);
    const nextClip = window.setTimeout(() => setActiveClip(activeClip === 'A' ? 'B' : 'A'), 8000);
    return () => {
      clearTimeout(pausePrevious);
      clearTimeout(nextClip);
    };
  }, [canPlay, activeClip]);

  useEffect(() => {
    const first = videoRefA.current;
    const second = videoRefB.current;
    return () => {
      first?.pause();
      second?.pause();
    };
  }, []);

  return (
    <section className="w-full px-4 sm:px-6 md:px-10 lg:px-16 py-24 border-t border-line/10 bg-app">
      <div className="relative rounded-[2.5rem] bg-gradient-to-br from-surface to-surfaceSubtle border border-line/15 overflow-hidden p-8 sm:p-12 md:p-16 grid lg:grid-cols-12 gap-10 items-center shadow-xl">
        {/* Ambient Glow */}
        <div
          className="absolute top-0 right-0 w-[450px] h-[450px] pointer-events-none"
          style={{
            background: 'radial-gradient(circle at 100% 0%, rgb(var(--accent-rgb) / 0.12), transparent 70%)',
          }}
        />

        {/* Content Column */}
        <div className="lg:col-span-7 space-y-6 z-10">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-ink tracking-tight leading-tight">
            Visit our <span className="text-gradient">showroom</span>
          </h2>

          <p className="text-sm sm:text-base text-ink/65 leading-relaxed max-w-xl">
            Explore chairs, desks and finishes in person. Our team can help you choose furniture for your workspace.
          </p>

          <div className="space-y-4 pt-2">
            {/* Hyderabad Flagship */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white/70 dark:bg-surface/85 border border-white/80 dark:border-white/15 shadow-[0_12px_28px_rgba(0,0,0,0.06),_inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.4),_inset_0_1px_0_rgba(255,255,255,0.1)] hover:border-accent/40 hover:-translate-y-0.5 transition-all flex items-start gap-4">
              <span className="text-2xl mt-0.5">📍</span>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-extrabold text-sm text-ink">Hyderabad Flagship Showroom</h4>
                  <span className="px-2.5 py-0.5 rounded-full bg-accent text-white text-[10px] font-bold border border-accent/25 shadow-[0_0_10px_rgb(var(--accent-rgb)/0.2)]">
                    Primary Showroom
                  </span>
                </div>
                <p className="text-xs text-ink/75">
                  5-8-91/5, Mahesh Nagar Colony, Abids, Hyderabad, Telangana – 500001
                </p>
                <p className="text-[11px] text-ink/50">
                  Mon – Sat: 10:00 AM – 8:00 PM IST (Sundays by appointment)
                </p>
              </div>
            </div>

            {/* Hyderabad Warehouse & Logistics */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white/70 dark:bg-surface/85 border border-white/80 dark:border-white/15 shadow-[0_12px_28px_rgba(0,0,0,0.06),_inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.4),_inset_0_1px_0_rgba(255,255,255,0.1)] hover:border-accent/40 hover:-translate-y-0.5 transition-all flex items-start gap-4">
              <span className="text-2xl mt-0.5">🏢</span>
              <div className="space-y-1">
                <h4 className="font-extrabold text-sm text-ink">Hyderabad Warehouse &amp; Logistics Hub</h4>
                <p className="text-xs text-ink/75">
                  Kattedan Rd, Telangana NGOs Colony, Rajendranagar Mandal,
                  Hyderabad, Telangana – 500077
                </p>
                <p className="text-[11px] text-ink/50">
                  Mon – Sat: 10:00 AM – 7:30 PM IST · Bulk B2B Dispatches
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href="https://maps.app.goo.gl/SvXdqnLb9Jdx9hBx8"
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-3.5 rounded-full bg-ink text-app text-xs uppercase tracking-wider font-extrabold shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
            >
              <span>Get Directions on Google Maps</span>
              <span>↗</span>
            </a>
            <Link
              href="/contact?intent=consultation#contact-form"
              className="px-6 py-3.5 rounded-full border border-line/15 text-xs font-bold text-ink hover:bg-surfaceSubtle transition-all"
            >
              Schedule Consultation
            </Link>
          </div>
        </div>

        {/* Right side: Dual-Video Loop Player with Smooth Crossfade */}
        <div className="lg:col-span-5 relative z-10 flex justify-center">
          <div ref={stageRef} className="w-full max-w-md rounded-3xl overflow-hidden border border-line/15 shadow-2xl relative bg-[#0b0e12] aspect-[4/5]">
            {/* Video Clip A */}
            <video
              ref={videoRefA}
              src="/assets/videos/showroom-tour-1.mp4"
              poster="/assets/images/editorial-workspace.jpg"
              preload="none"
              muted
              playsInline
              loop
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[350ms] ${
                activeClip === 'A' ? 'opacity-100 z-10' : 'opacity-0 z-0'
              }`}
            />

            {/* Video Clip B */}
            <video
              ref={videoRefB}
              src="/assets/videos/showroom-tour-2.mp4"
              poster="/assets/images/beso-curated-executive-suite.jpg"
              preload="none"
              muted
              playsInline
              loop
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[350ms] ${
                activeClip === 'B' ? 'opacity-100 z-10' : 'opacity-0 z-0'
              }`}
            />

            {/* Subtle bottom vignette & badge */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 pointer-events-none z-20" />


            <div className="absolute bottom-6 left-6 right-6 z-20 text-white space-y-1">
              <div className="flex items-center gap-1.5 mb-1">
                <span
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    activeClip === 'A' ? 'w-6 bg-accent' : 'w-2 bg-white/40'
                  }`}
                />
                <span
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    activeClip === 'B' ? 'w-6 bg-accent' : 'w-2 bg-white/40'
                  }`}
                />
              </div>
              <h4 className="text-base font-extrabold">Walk Through Our Experience Center</h4>
              <p className="text-xs text-white/70">
                Over 40+ configured ergonomic chairs, director tables, and dual-motor smart desks available to test.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
