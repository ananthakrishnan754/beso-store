'use client';

import React from 'react';
import Link from 'next/link';

export function RelatedWorksSection() {
  const projects = [
    {
      id: 'proj-1',
      title: 'Zerodha Technology Hub',
      sector: 'Fintech Headquarters',
      city: 'Bengaluru',
      scope: '180 Workstations & Ergonomic Seating',
      year: '2024',
      image: '/assets/images/portfolio-zerodha.png',
      fallbackImage: '/assets/images/editorial-workspace.jpg',
      productsUsed: [
        { name: 'EZEEBEE Zig Zag Executive Chair', slug: 'ezeebee-zig-zag-executive-chair' },
        { name: 'BESO Horizon Manager Table', slug: 'beso-horizon-manager-table' },
      ],
      description: 'Office workstations with chairs and cable-managed desks.',
    },
    {
      id: 'proj-2',
      title: 'Ather Studio Workspace',
      sector: 'EV Design Studio',
      city: 'Whitefield, Bengaluru',
      scope: '65 Height-Adjustable Desking Clusters',
      year: '2023',
      image: '/assets/images/portfolio-ather.png',
      fallbackImage: '/assets/images/beso-curated-executive-suite.jpg',
      productsUsed: [
        { name: 'BESO FlexRise Smart Desk', slug: 'beso-flexrise-height-adjustable-table' },
        { name: 'EZEEBEE Mesh Manager Chair', slug: 'ezeebee-mesh-manager-chair' },
      ],
      description: 'Height-adjustable workstations for a shared office.',
    },
    {
      id: 'proj-3',
      title: 'Khosla Ventures Innovation Suite',
      sector: 'Executive Venture Offices',
      city: 'Mumbai',
      scope: 'C-Suite Furniture & Boardroom Desking',
      year: '2023',
      image: '/assets/images/portfolio-khosla.png',
      fallbackImage: '/assets/images/editorial-workspace.jpg',
      productsUsed: [
        { name: 'BESO Prestige Executive Chair', slug: 'beso-prestige-executive-chair' },
        { name: 'BESO Crown Executive Chair', slug: 'beso-crown-executive-chair' },
      ],
      description: 'Executive seating and conference furniture.',
    },
  ];

  return (
    <section className="w-full px-4 sm:px-6 md:px-10 lg:px-16 py-24 border-t border-line/10 bg-app">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
        <div>
          <span className="text-xs font-bold text-accent uppercase tracking-widest block mb-1">
            Our work
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-ink tracking-tight">
            Office projects
          </h2>
          <p className="text-sm text-ink/50 mt-1 max-w-xl">
            Explore office and workspace furniture projects.
          </p>
        </div>

        <a
          href="https://wa.me/918099952624?text=Hi%20BESO!%20I%20want%20to%20discuss%20a%20commercial%20workspace%20fit-out."
          target="_blank"
          rel="noopener noreferrer"
          className="self-start md:self-auto px-6 py-3 rounded-full border border-line/15 text-xs font-bold uppercase tracking-wider text-ink hover:bg-surfaceSubtle transition-all"
        >
          Discuss a project ↗
        </a>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {projects.map((proj) => (
          <div
            key={proj.id}
            className="group rounded-3xl border border-white/80 dark:border-white/15 bg-gradient-to-br from-white/85 via-white/65 to-[#FFF7EC]/40 dark:from-surface/90 dark:via-surfaceSubtle/85 dark:to-app/90 backdrop-blur-2xl shadow-[0_20px_50px_rgba(79,49,20,0.08),_inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.55),_inset_0_1px_0_rgba(255,255,255,0.12)] overflow-hidden hover:border-accent/50 dark:hover:border-accent/40 hover:-translate-y-1 transition-all duration-300 flex flex-col"
          >
            {/* Project Image */}
            <div className="relative aspect-[16/10] bg-[#0d1115] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                loading="lazy" decoding="async" src={proj.image}
                onError={(e) => {
                  // Fallback if image not generated yet
                  (e.currentTarget as HTMLImageElement).src = proj.fallbackImage;
                }}
                alt={proj.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md text-white text-[10px] font-bold border border-white/20">
                {proj.sector}
              </div>
              <div className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-white/90 text-[10px] font-mono border border-white/20">
                {proj.city} · {proj.year}
              </div>
            </div>

            {/* Info */}
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="font-extrabold text-lg text-ink group-hover:text-accent transition-colors">
                  {proj.title}
                </h3>
                <p className="text-xs font-bold text-accent mt-1">
                  Scope: {proj.scope}
                </p>
                <p className="text-xs text-ink/70 mt-2 leading-relaxed">
                  {proj.description}
                </p>
              </div>

              {/* Products Deployed */}
              <div className="pt-3 border-t border-white/60 dark:border-white/10 space-y-2">
                <span className="text-[10px] font-bold text-ink/50 uppercase tracking-widest block">
                  Furniture used:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {proj.productsUsed.map((p) => (
                    <Link
                      key={p.slug}
                      href={`/products/${p.slug}`}
                      className="px-3 py-1 rounded-full bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[11px] font-semibold text-ink hover:text-accent hover:border-accent/40 backdrop-blur-md transition-all shadow-sm"
                    >
                      {p.name} →
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
