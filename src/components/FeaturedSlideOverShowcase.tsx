'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { getCatalogProducts } from '@/lib/catalog';

function formatPrice(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

interface FeatureSpec {
  icon: string;
  highlight: string;
  sub: string;
  category: string;
}

interface FlagshipSlide {
  id: number;
  index: number;
  name: string;
  tagline: string;
  price: number;
  originalPrice?: number;
  image: string;
  fallbackImage: string;
  slug: string;
  desc: string;
  specs: { label: string; value: string }[];
  featureSpecs: FeatureSpec[];
}

const FLAGSHIP_SLIDES: FlagshipSlide[] = [
  {
    id: 80,
    index: 0,
    name: 'L Shape 10.5ft Table — MK-D0132',
    tagline: 'MDF Board · 2 Side Storage · Socket Box',
    price: 32990,
    image: '/assets/images/products/l-shape-table-mk-d0132.webp',
    fallbackImage: '/assets/images/products/l-shape-table-mk-d0132-showroom.jpg',
    slug: 'l-shape-table-mk-d0132',
    desc: 'Brown and grey L-shaped table with MDF board, PVC lamination, storage on both sides and a socket box.',
    specs: [
      { label: 'Model', value: 'MK-D0132' },
      { label: 'Dimensions', value: '3200 × 2200 × 760 mm' },
      { label: 'Colour', value: 'Brown + Grey' },
      { label: 'Features', value: '2 Side Storage + Socket Box' },
    ],
    featureSpecs: [
      { icon: '▭', highlight: '3200 × 2200', sub: '760 mm height', category: 'DIMENSIONS' },
      { icon: '▱', highlight: '2 Side Storage', sub: 'Built-in storage', category: 'STORAGE' },
      { icon: '◎', highlight: 'Socket Box', sub: 'Power access', category: 'POWER' },
      { icon: '♢', highlight: 'MDF + PVC', sub: 'Lamination finish', category: 'MATERIAL' },
    ],
  },
  {
    id: 84,
    index: 1,
    name: 'L Shape 10.5ft Table — ZW-B32M',
    tagline: 'L-Shape 10.5ft Table · Brown + Cream',
    price: 32990,
    image: '/assets/images/products/l-shape-table-zw-b32m.webp',
    fallbackImage: '/assets/images/products/l-shape-table-zw-b32m.png',
    slug: 'l-shape-table-zw-b32m',
    desc: 'Brown and cream L-shaped 10.5 ft executive table.',
    specs: [
      { label: 'Model', value: 'ZW-B32M' },
      { label: 'Dimensions', value: '3200 × 2125 × 760 mm' },
      { label: 'Colour', value: 'Brown + Cream' },
      { label: 'Format', value: 'L-Shape 10.5ft Table' },
    ],
    featureSpecs: [
      { icon: '▭', highlight: '3200 × 2125', sub: '760 mm height', category: 'DIMENSIONS' },
      { icon: '◈', highlight: 'Brown + Cream', sub: 'Colour combination', category: 'COLOUR' },
      { icon: '◫', highlight: 'L-Shape 10.5ft', sub: 'Table shape', category: 'FORMAT' },
      { icon: '♢', highlight: 'ZW-B32M', sub: 'Model code', category: 'MODEL' },
    ],
  },
  {
    id: 86,
    index: 2,
    name: 'L Shape 10.5ft Table — D0132 Dark Grey + Walnut',
    tagline: 'L-Shape 10.5ft Table · Dark Grey + Walnut',
    price: 32990,
    image: '/assets/images/products/l-shape-table-d0132-dark-grey-walnut.webp',
    fallbackImage: '/assets/images/products/l-shape-table-d0132-dark-grey-walnut.png',
    slug: 'l-shape-table-d0132-dark-grey-walnut',
    desc: 'Dark grey and walnut L-shaped 10.5 ft executive table.',
    specs: [
      { label: 'Model', value: 'D0132' },
      { label: 'Dimensions', value: '3200 × 2300 × 750 mm' },
      { label: 'Colour', value: 'Dark Grey + Walnut' },
      { label: 'Format', value: 'L-Shape 10.5ft Table' },
    ],
    featureSpecs: [
      { icon: '▭', highlight: '3200 × 2300', sub: '750 mm height', category: 'DIMENSIONS' },
      { icon: '◈', highlight: 'Dark Grey + Walnut', sub: 'Colour combination', category: 'COLOUR' },
      { icon: '◫', highlight: 'L-Shape 10.5ft', sub: 'Table shape', category: 'FORMAT' },
      { icon: '♢', highlight: 'D0132', sub: 'Model code', category: 'MODEL' },
    ],
  },
];

const DESKTOP_SHOWCASE = '(min-width: 1280px) and (min-height: 720px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const clampProgress = (value: number) => Math.min(1, Math.max(0, value));
const easeProgress = (value: number) => {
  const t = clampProgress(value);
  return t * t * (3 - 2 * t);
};

export function FeaturedSlideOverShowcase() {
  const { addToCart, isInWishlist, toggleWishlist, isInCompare, toggleCompare } = useCart();
  const all = React.useMemo(() => getCatalogProducts(), []);
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const navigationRef = useRef<(index: number) => void>(() => {});
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    const track = trackRef.current;
    if (!section || !sticky || !track) return;

    const cards = Array.from(track.children) as HTMLDivElement[];
    const media = window.matchMedia(DESKTOP_SHOWCASE);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let start = 0;
    let span = 1;
    let progress = 0;
    let lastTime = 0;
    let active = -1;

    const updateIndicator = (index: number, amount: number) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = 'scaleX(' + amount.toFixed(3) + ')';
      }
      if (index === active) return;
      active = index;
      setActiveSlideIdx(index);
      cards.forEach((card, i) => {
        card.inert = media.matches && i !== index;
      });
    };

    const renderDesktop = (amount: number) => {
      const first = easeProgress((amount - 0.04) / 0.44);
      const second = easeProgress((amount - 0.52) / 0.44);
      const positions = [0, (1 - first) * 100, (1 - second) * 100];
      const visible = [first < 1, first > 0 && second < 1, second > 0];
      cards.forEach((card, i) => {
        const transform = 'translate3d(0,' + positions[i].toFixed(2) + '%,0)';
        if (card.style.transform !== transform) card.style.transform = transform;
        const visibility = visible[i] ? 'visible' : 'hidden';
        if (card.style.visibility !== visibility) card.style.visibility = visibility;
      });
      updateIndicator(second >= 0.5 ? 2 : first >= 0.5 ? 1 : 0, amount);
    };

    const measure = () => {
      if (!media.matches) return;
      const top = parseFloat(getComputedStyle(sticky).top) || 0;
      start = section.getBoundingClientRect().top + window.scrollY - top;
      span = Math.max(1, section.offsetHeight - sticky.offsetHeight);
    };

    const renderSwipe = () => {
      const max = track.scrollWidth - track.clientWidth;
      const amount = max > 0 ? clampProgress(track.scrollLeft / max) : 0;
      updateIndicator(Math.round(amount * (cards.length - 1)), amount);
    };

    const tick = (time: number) => {
      frame = 0;
      if (!media.matches) {
        renderSwipe();
        return;
      }
      const target = clampProgress((window.scrollY - start) / span);
      const delta = target - progress;
      if (Math.abs(delta) < 0.002 || document.hidden) {
        progress = target;
        lastTime = 0;
        renderDesktop(progress);
        return;
      }
      const elapsed = lastTime ? Math.min(50, time - lastTime) : 16;
      lastTime = time;
      progress += delta * (1 - Math.exp(-elapsed / 48));
      renderDesktop(progress);
      frame = requestAnimationFrame(tick);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onPageScroll = () => {
      if (!media.matches) return;
      const target = clampProgress((window.scrollY - start) / span);
      if (Math.abs(target - progress) > 0.0001) schedule();
    };
    const onTrackScroll = () => {
      if (!media.matches) schedule();
    };
    const resize = () => {
      measure();
      schedule();
    };
    const configure = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      active = -1;
      cards.forEach(card => {
        card.style.removeProperty('transform');
        card.style.removeProperty('visibility');
        card.inert = false;
      });
      if (media.matches) {
        track.scrollLeft = 0;
        measure();
        progress = clampProgress((window.scrollY - start) / span);
        renderDesktop(progress);
      } else {
        renderSwipe();
      }
    };

    navigationRef.current = (index) => {
      const behavior = reducedMotion.matches ? 'auto' : 'smooth';
      if (media.matches) {
        measure();
        window.scrollTo({ top: start + span * index / (cards.length - 1), behavior });
      } else {
        track.scrollTo({ left: cards[index].offsetLeft, behavior });
      }
    };

    configure();
    const observer = new ResizeObserver(resize);
    observer.observe(section);
    observer.observe(document.body);
    media.addEventListener('change', configure);
    window.addEventListener('scroll', onPageScroll, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    track.addEventListener('scroll', onTrackScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener('change', configure);
      window.removeEventListener('scroll', onPageScroll);
      window.removeEventListener('resize', resize);
      track.removeEventListener('scroll', onTrackScroll);
    };
  }, []);

  return (
    <section ref={sectionRef} className="showcase-section relative w-full border-t border-line/10 bg-app">
      <div ref={stickyRef} className="showcase-sticky flex flex-col gap-3 pt-4 pb-4 px-4 sm:px-6 md:px-10 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-3 z-40">
          <h2 className="home-showcase-heading text-xl sm:text-2xl md:text-3xl font-semibold text-ink tracking-tight">
            Featured desks
          </h2>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 p-1 rounded-full bg-white/45 dark:bg-white/[0.06] backdrop-blur-xl border border-white/60 dark:border-white/15 shadow-[0_8px_24px_rgba(79,49,20,0.08),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.1)]">
              {FLAGSHIP_SLIDES.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => navigationRef.current(index)}
                  className={'px-3.5 py-2 rounded-full text-xs font-mono font-bold transition-colors duration-150 ' +
                    (activeSlideIdx === index
                      ? 'showcase-active-slide bg-ink text-app shadow-sm'
                      : 'text-ink/55 hover:text-ink hover:bg-white/50 dark:hover:bg-white/10')}
                  aria-label={'Show desk ' + (index + 1)}
                  aria-pressed={activeSlideIdx === index}
                >
                  0{index + 1}
                </button>
              ))}
            </div>
            <div className="hidden sm:flex w-28 h-2 bg-white/40 dark:bg-white/[0.06] backdrop-blur-xl rounded-full overflow-hidden border border-white/60 dark:border-white/15 p-0.5">
              <div ref={progressBarRef} className="h-full w-full bg-accent rounded-full origin-left" style={{ transform: 'scaleX(0)' }} />
            </div>
          </div>
        </div>

        <div ref={trackRef} className="showcase-track" aria-label="Featured desks">
          {FLAGSHIP_SLIDES.map((slide) => (
            <div key={slide.id} className="showcase-card relative flex flex-col lg:grid lg:grid-cols-12 gap-3 sm:gap-5 lg:gap-8 items-center justify-center rounded-[2.2rem] p-4 sm:p-6 md:p-8 lg:p-10 bg-white/55 dark:bg-white/[0.06] backdrop-blur-2xl backdrop-saturate-150 border border-white/70 dark:border-white/15 shadow-[0_24px_80px_rgba(79,49,20,0.16),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.12)]">
              <SlideContent
                slide={slide}
                allProducts={all}
                onAddToCart={addToCart}
                isInWishlist={isInWishlist}
                toggleWishlist={toggleWishlist}
                isInCompare={isInCompare}
                toggleCompare={toggleCompare}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const SlideContent = React.memo(function SlideContent({
  slide,
  allProducts,
  onAddToCart,
  isInWishlist,
  toggleWishlist,
  isInCompare,
  toggleCompare,
}: {
  slide: any;
  allProducts: any[];
  onAddToCart: (p: any, qty: number) => void;
  isInWishlist?: (id: number) => boolean;
  toggleWishlist?: (id: number) => void;
  isInCompare?: (id: number) => boolean;
  toggleCompare?: (id: number) => void;
}) {
  const activeProduct = allProducts.find((p) => p.id === slide.id) || slide;
  const wishlisted = isInWishlist ? isInWishlist(slide.id) : false;
  const comparing = isInCompare ? isInCompare(slide.id) : false;

  const discountPercent = slide.originalPrice
    ? Math.round(((slide.originalPrice - slide.price) / slide.originalPrice) * 100)
    : null;

  return (
    <>
      {/* Specular glass sheen highlight & ambient corner illumination */}
      <div
        className="showcase-sheen absolute inset-0 pointer-events-none rounded-[2.2rem]"
      />

      {/* Left Column on Desktop / Bottom on Mobile: Information & Spec Architecture */}
      <div className="lg:col-span-5 space-y-2.5 sm:space-y-3.5 z-10 order-2 lg:order-1 w-full">
        {/* Title & Editorial Description */}
        <div>
          <h3 className="text-2xl sm:text-3xl md:text-4xl lg:text-[2.25rem] xl:text-[2.6rem] font-display font-semibold text-ink tracking-tight leading-[1.06]">
            {slide.name}
          </h3>
          <p className="text-xs sm:text-sm text-ink/75 font-normal mt-1 leading-relaxed max-w-xl">
            {slide.desc}
          </p>
        </div>

        {/* 4 Frosted Glass Feature Tiles (Inspired by beso-product-card.html) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-2.5 my-1 sm:my-2">
          {slide.featureSpecs.map((f: any) => (
            <div
              key={f.category}
              className="min-h-[88px] sm:min-h-[105px] p-2.5 sm:p-3 text-center rounded-2xl border border-white/70 dark:border-white/15 bg-white/45 dark:bg-white/5 shadow-[0_8px_20px_rgba(77,48,21,0.04)] flex flex-col items-center justify-between transition-colors duration-150 hover:bg-white/60 dark:hover:bg-white/10 hover:shadow-md"
            >
              <div className="w-8 h-8 rounded-full border border-white/90 dark:border-white/20 bg-white/70 dark:bg-white/10 text-accent flex items-center justify-center text-xs font-bold shadow-sm showcase-spec-icon">
                {f.icon}
              </div>
              <div className="my-0.5">
                <b className="block text-xs font-bold text-ink leading-tight">
                  {f.highlight}
                </b>
                <span className="block text-[10px] text-ink/65 leading-tight mt-0.5">
                  {f.sub}
                </span>
              </div>
              <small className="block text-[8.5px] font-bold tracking-widest text-faint uppercase">
                {f.category}
              </small>
            </div>
          ))}
        </div>

        {/* Price, Shipping & Interactive Action Buttons */}
        <div className="space-y-2 pt-2 border-t border-white/60 dark:border-white/10">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink tracking-tight">
              {formatPrice(slide.price)}
            </span>
            {slide.originalPrice && (
              <span className="text-sm text-ink/40 line-through font-medium">
                {formatPrice(slide.originalPrice)}
              </span>
            )}
            {discountPercent && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#F9DFAD] dark:bg-surface-2 text-[#9A5B0B] dark:text-ink text-[11px] font-extrabold shadow-sm">
                {discountPercent}% OFF
              </span>
            )}
          </div>


          <div className="flex items-center gap-2.5 pt-1.5 flex-wrap">
            {/* Primary Add to Cart button */}
            <button
              type="button"
              onClick={() => onAddToCart(activeProduct, 1)}
              className="showcase-cta px-6 sm:px-8 py-3 rounded-full bg-[#2D1B10] text-[#FFFAF3] text-xs font-extrabold uppercase tracking-wider shadow-[0_10px_22px_rgba(61,37,29,0.25)] hover:translate-y-[-2px] hover:shadow-[0_14px_28px_rgba(61,37,29,0.3)] active:translate-y-0 transition-colors duration-150 flex items-center gap-2"
            >
              <span>Add to Cart</span>
            </button>

            {/* Secondary Full Specs glass button */}
            <Link
              href={`/products/${slide.slug}`}
              className="showcase-secondary px-5 py-3 rounded-full bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-bold text-ink hover:bg-white/75 transition-colors duration-150 shadow-sm flex items-center gap-1.5"
            >
              <span>Full Specs</span>
              <span>→</span>
            </Link>

            {/* Wishlist round glass button */}
            {toggleWishlist && (
              <button
                type="button"
                onClick={() => toggleWishlist(slide.id)}
                className={`w-11 h-11 rounded-full border transition-colors duration-150 flex items-center justify-center shadow-sm ${
                  wishlisted
                    ? 'bg-rose-50 border-rose-300 text-rose-500'
                    : 'showcase-secondary bg-white/55 dark:bg-white/10 border-white/80 dark:border-white/20 text-ink/60 hover:text-rose-500 hover:bg-white/75'
                }`}
                title={wishlisted ? 'In Wishlist' : 'Add to Wishlist'}
                aria-label="Wishlist"
              >
                <svg
                  className="w-4 h-4 fill-current"
                  viewBox="0 0 24 24"
                  fill={wishlisted ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </button>
            )}

            {/* Compare glass button with explicit label */}
            {toggleCompare && (
              <button
                type="button"
                onClick={() => toggleCompare(slide.id)}
                className={`h-11 px-4 rounded-full border transition-colors duration-150 inline-flex items-center justify-center gap-2 text-xs font-bold shadow-sm ${
                  comparing
                    ? 'showcase-compare-active bg-accent/25 border-accent text-accent'
                    : 'showcase-secondary bg-white/55 dark:bg-white/10 border-white/80 dark:border-white/20 text-ink/60 hover:text-ink hover:bg-white/75'
                }`}
                title={comparing ? 'Comparing' : 'Compare'}
                aria-label="Compare"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
                </svg>
                <span>{comparing ? 'Comparing' : 'Compare'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Product image area */}
      <div className="lg:col-span-7 flex items-center justify-center relative z-10 w-full order-1 lg:order-2">
        <div className="showcase-product-stage w-full aspect-[16/9] lg:aspect-[4/3] max-h-[550px] rounded-[1.8rem] sm:rounded-[2rem] relative overflow-hidden group flex items-center justify-center">
          <Link
            href={`/products/${slide.slug}`}
            className="w-full h-full flex items-center justify-center relative cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            aria-label={`View ${slide.name} specifications`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.image}
              decoding="async"
              onError={(e) => {
                if (e.currentTarget.getAttribute('src') !== slide.fallbackImage) {
                  e.currentTarget.src = slide.fallbackImage;
                }
              }}
              alt={slide.name}
              className="showcase-product-image w-full h-full object-contain p-1 sm:p-2 lg:p-3 group-hover:scale-[1.025] transition-transform duration-200"
            />
            <span aria-hidden="true" className="absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-surface border border-line/15 text-ink flex items-center justify-center text-base group-hover:border-accent transition-colors">
              ↗
            </span>
          </Link>
        </div>
      </div>
    </>
  );
});

