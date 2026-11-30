'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface OdcNavbarProps {
  forceActive?: 'talents' | 'cartographie' | 'evaluate';
}

export default function OdcNavbar({ forceActive }: OdcNavbarProps) {
  const pathname = usePathname();

  const isCartographieActive =
    forceActive === 'cartographie' ||
    pathname?.startsWith('/cartographie') ||
    pathname?.startsWith('/talent');

  const isEvaluateActive =
    !isCartographieActive &&
    (forceActive === 'evaluate' || pathname?.startsWith('/evaluate'));

  const isTalentsActive =
    !isCartographieActive &&
    !isEvaluateActive &&
    (forceActive === 'talents' || pathname === '/search' || pathname === '/');

  return (
    <header className="bg-black text-white">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-center gap-8 px-4 text-sm font-semibold">
        <Link
          href="/search"
          className={`flex h-full items-center border-b-2 transition ${
            isTalentsActive
              ? 'border-[#FF7900] text-[#FF7900]'
              : 'border-transparent text-white hover:text-[#FF7900]'
          }`}
        >
          Talents
        </Link>

        <Link
          href="/talent"
          className={`flex h-full items-center border-b-2 transition ${
            isCartographieActive
              ? 'border-[#FF7900] text-[#FF7900]'
              : 'border-transparent text-white hover:text-[#FF7900]'
          }`}
        >
          Cartographie
        </Link>

        <Link
          href="/evaluate"
          className={`flex h-full items-center border-b-2 transition ${
            isEvaluateActive
              ? 'border-[#FF7900] text-[#FF7900]'
              : 'border-transparent text-white hover:text-[#FF7900]'
          }`}
        >
          Évaluer un talent
        </Link>
      </nav>
    </header>
  );
}