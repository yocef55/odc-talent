'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';

export function OrangeIcon({ sizeClass = 'w-11 h-11' }: { sizeClass?: string }) {
  return (
    <div
      className={`${sizeClass} bg-[#FF7900] flex items-end justify-start p-1.5 flex-shrink-0 select-none rounded-sm shadow-sm`}
      aria-label="Groupe Orange"
    >
      <span className="text-white font-bold text-[11px] leading-none tracking-tight">
        orange
      </span>
    </div>
  );
}

export default function OdcNavbar() {
  const router = useRouter();
  const pathname = usePathname();

  const isTalentsActive =
    pathname?.startsWith('/search') || pathname?.startsWith('/talent');
  const isCartographyActive = pathname?.startsWith('/cartography');
  const isEvaluateActive = pathname?.startsWith('/evaluate');

  const handleLogout = () => {
    router.push('/');
  };

  return (
    <header className="bg-black text-white px-6 md:px-10 h-20 flex items-center justify-between border-b border-zinc-900">
      <div
        className="flex items-center gap-3.5 cursor-pointer"
        onClick={() => router.push('/search')}
      >
        <OrangeIcon sizeClass="w-11 h-11" />
        <span className="text-lg md:text-xl font-bold tracking-tight text-white">
          Orange Digital Center
        </span>
      </div>

      <nav className="hidden md:flex items-center gap-8 h-full text-sm font-semibold">
        <button
          type="button"
          onClick={() => router.push('/search')}
          className={`h-full flex items-center border-b-[3px] transition ${
            isTalentsActive
              ? 'text-[#FF7900] border-[#FF7900]'
              : 'text-white border-transparent hover:text-[#FF7900]'
          }`}
        >
          Talents
        </button>

        <button
          type="button"
          onClick={() => router.push('/cartography')}
          className={`h-full flex items-center border-b-[3px] transition ${
            isCartographyActive
              ? 'text-[#FF7900] border-[#FF7900]'
              : 'text-white border-transparent hover:text-[#FF7900]'
          }`}
        >
          Cartographie
        </button>

        <button
          type="button"
          onClick={() => router.push('/evaluate')}
          className={`h-full flex items-center border-b-[3px] transition ${
            isEvaluateActive
              ? 'text-[#FF7900] border-[#FF7900]'
              : 'text-white border-transparent hover:text-[#FF7900]'
          }`}
        >
          Évaluer un talent
        </button>
      </nav>

      <div className="text-right leading-snug">
        <p className="text-sm font-bold text-white">Admin ODC</p>
        <button
          type="button"
          onClick={handleLogout}
          className="text-xs text-gray-300 hover:text-[#FF7900] transition"
        >
          Se déconnecter
        </button>
      </div>
    </header>
  );
}