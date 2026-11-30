'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import OdcNavbar from '@/components/OdcNavbar';

export default function FirstTalentRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function redirectToFirstTalent() {
      try {
        const res = await fetch(`/api/evaluate?t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });
        const text = await res.text();
        const json = text ? JSON.parse(text) : {};

        const list = Array.isArray(json)
          ? json
          : Array.isArray(json?.talents)
          ? json.talents
          : Array.isArray(json?.data)
          ? json.data
          : [];

        if (!active) return;

        if (list.length > 0 && list[0]?.id) {
          router.replace(`/talent/${encodeURIComponent(String(list[0].id))}`);
        } else {
          router.replace('/search');
        }
      } catch {
        if (active) {
          router.replace('/search');
        }
      }
    }

    redirectToFirstTalent();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <OdcNavbar forceActive="cartographie" />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <p className="text-sm font-medium text-gray-600">
          Chargement du premier profil candidat...
        </p>
      </main>
    </div>
  );
}