'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface OdcNavbarProps {
  forceActive?: 'search' | 'map' | 'cartographie' | 'evaluate';
}

export default function OdcNavbar({ forceActive }: OdcNavbarProps) {
  const pathname = usePathname();

  const isSearchActive = forceActive === 'search' || pathname?.startsWith('/search');
  const isMapActive =
    forceActive === 'map' || forceActive === 'cartographie' || pathname?.startsWith('/talent');
  const isEvaluateActive = forceActive === 'evaluate' || pathname?.startsWith('/evaluate');

  return (
    <header className="w-full bg-black text-white border-b border-gray-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Logo carré orange + Orange Digital Center */}
        <Link href="/search" className="flex items-center gap-3.5 shrink-0 group">
          <span className="w-11 h-11 bg-[#FF7900] flex items-end justify-start px-1.5 pb-1.5 text-white font-bold text-[11px] tracking-tighter leading-none select-none shrink-0">
            orange
          </span>
          <span className="text-lg sm:text-xl font-bold tracking-tight text-white group-hover:text-[#FF7900] transition leading-none">
            Orange Digital Center
          </span>
        </Link>

        {/* Navigation principale */}
        <nav className="flex items-center gap-6 text-sm font-bold">
          <Link
            href="/search"
            className={`py-5 border-b-2 transition ${
              isSearchActive
                ? 'border-[#FF7900] text-[#FF7900]'
                : 'border-transparent text-white hover:text-[#FF7900]'
            }`}
          >
            Talents
          </Link>

          <Link
            href="/talent/1"
            className={`py-5 border-b-2 transition ${
              isMapActive
                ? 'border-[#FF7900] text-[#FF7900]'
                : 'border-transparent text-white hover:text-[#FF7900]'
            }`}
          >
            Cartographie
          </Link>

          <Link
            href="/evaluate"
            className={`py-5 border-b-2 transition ${
              isEvaluateActive
                ? 'border-[#FF7900] text-[#FF7900]'
                : 'border-transparent text-white hover:text-[#FF7900]'
            }`}
          >
            Évaluer un talent
          </Link>
        </nav>

        {/* Espace équilibrant sur grand écran */}
        <div className="hidden xl:block w-44 shrink-0" />
      </div>
    </header>
  );
}