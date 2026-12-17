'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import OdcNavbar from '@/components/OdcNavbar';
import ExcelImportModal from '@/components/ExcelImportModal';

interface TalentItem {
  id: string | number;
  full_name?: string;
  promo?: string;
  bio?: string;
  is_bilingual?: boolean;
  tags?: string[];
  created_at?: string;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const STOP_WORDS = new Set([
  'je',
  'tu',
  'il',
  'elle',
  'nous',
  'vous',
  'ils',
  'elles',
  'veux',
  'veut',
  'voudrais',
  'cherche',
  'recherche',
  'trouver',
  'trouve',
  'un',
  'une',
  'des',
  'le',
  'la',
  'les',
  'du',
  'de',
  'd',
  'et',
  'ou',
  'avec',
  'pour',
  'en',
  'dans',
  'sur',
  'qui',
  'est',
  'sont',
  'profil',
  'profils',
  'talent',
  'talents',
  'developpeur',
  'developpeuse',
]);

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractKeywords(query: string): string[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];
  const words = normalized.split(' ').filter(Boolean);
  const meaningful = words.filter((w) => w.length > 1 && !STOP_WORDS.has(w));
  return meaningful.length > 0 ? meaningful : words;
}

function getVisiblePages(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: (number | 'ellipsis')[] = [1];

  if (currentPage > 3) {
    pages.push('ellipsis');
  }

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  if (currentPage < totalPages - 2) {
    pages.push('ellipsis');
  }

  pages.push(totalPages);
  return pages;
}

function SearchContent() {
  const router = useRouter();
  const [talents, setTalents] = useState<TalentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inputQuery, setInputQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [bilingualOnly, setBilingualOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const pageSize = 12;

  const fetchTalents = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      let { data, error: dbError } = await supabase
        .from('talents')
        .select('*')
        .order('created_at', { ascending: false })
        .range(0, 4999);

      if (dbError && dbError.message.toLowerCase().includes('created_at')) {
        const fallback = await supabase
          .from('talents')
          .select('*')
          .range(0, 4999);
        data = fallback.data;
        dbError = fallback.error;
      }

      if (dbError) {
        throw new Error(dbError.message);
      }

      setTalents(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du chargement des talents.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTalents();
  }, [fetchTalents]);

  const filteredTalents = useMemo(() => {
    const keywords = extractKeywords(appliedQuery);

    return talents.filter((talent) => {
      if (bilingualOnly && !talent.is_bilingual) {
        return false;
      }

      if (keywords.length === 0) {
        return true;
      }

      const haystack = normalizeText(
        [
          talent.full_name || '',
          talent.promo || '',
          talent.bio || '',
          talent.is_bilingual ? 'bilingue anglais francais fr en' : 'francais',
          Array.isArray(talent.tags) ? talent.tags.join(' ') : '',
        ].join(' ')
      );

      return keywords.every((kw) => haystack.includes(kw));
    });
  }, [talents, appliedQuery, bilingualOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredTalents.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedTalents = useMemo(() => {
    const startIdx = (safePage - 1) * pageSize;
    return filteredTalents.slice(startIdx, startIdx + pageSize);
  }, [filteredTalents, safePage]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(inputQuery);
    setCurrentPage(1);
  };

  const handleImportSuccess = async () => {
    setCurrentPage(1);
    await fetchTalents();
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <OdcNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-gray-300 bg-gray-50 hover:border-[#FF7900] hover:text-[#FF7900] text-gray-900 text-sm font-bold transition"
          >
            Importer Excel
          </button>

          <Link
            href="/evaluate?mode=create"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-gray-900 bg-white hover:border-[#FF7900] hover:text-[#FF7900] text-gray-900 text-sm font-bold transition"
          >
            + Ajouter un talent
          </Link>

          <Link
            href="/evaluate"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#FF7900] hover:bg-[#e56d00] text-white text-sm font-bold transition"
          >
            + Évaluer un talent
          </Link>
        </div>

        {/* Barre de recherche + Filtre bilingue */}
        <form
          onSubmit={handleSearchSubmit}
          className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex-1 flex items-center gap-2">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => {
                setInputQuery(e.target.value);
                setAppliedQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Ex : développeur java, react, spring boot, bilingue..."
              className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FF7900] bg-white text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
            />
            {inputQuery && (
              <button
                type="button"
                onClick={() => {
                  setInputQuery('');
                  setAppliedQuery('');
                  setCurrentPage(1);
                }}
                className="px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:border-gray-900 transition"
              >
                Effacer
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-bold text-gray-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={bilingualOnly}
              onChange={(e) => {
                setBilingualOnly(e.target.checked);
                setCurrentPage(1);
              }}
              className="w-4 h-4 accent-[#FF7900] rounded border-gray-300"
            />
            <span>Bilingues uniquement (FR / EN)</span>
          </label>
        </form>

        {/* Compteur */}
        {!loading && !error && (
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>
              Affichage de{' '}
              <strong className="text-gray-800">
                {filteredTalents.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
              </strong>{' '}
              à{' '}
              <strong className="text-gray-800">
                {Math.min(safePage * pageSize, filteredTalents.length)}
              </strong>{' '}
              sur <strong className="text-gray-800">{filteredTalents.length}</strong> talent(s)
            </span>
            <span>
              Page <strong className="text-gray-800">{safePage}</strong> / {totalPages}
            </span>
          </div>
        )}

        {/* Contenu */}
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-600 font-medium">
            Chargement de l&apos;annuaire des talents...
          </div>
        ) : error ? (
          <div className="p-6 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-semibold">
            {error}
          </div>
        ) : paginatedTalents.length === 0 ? (
          <div className="p-10 rounded-2xl border border-gray-200 text-center space-y-2">
            <p className="text-base font-bold text-gray-900">Aucun talent trouvé</p>
            <p className="text-sm text-gray-500">
              Essayez un autre mot-clé (ex. java, design, agile) ou réinitialisez les filtres.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedTalents.map((talent) => {
              const name = talent.full_name || 'Talent ODC';
              const shortCode = String(talent.id).slice(0, 4);
              return (
                <div
                  key={String(talent.id)}
                  className="rounded-2xl border border-gray-200 bg-white p-6 flex flex-col justify-between gap-5 hover:border-[#FF7900] transition shadow-xs"
                >
                  <div className="space-y-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center text-lg font-extrabold text-gray-800 flex-shrink-0">
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold text-gray-900 truncate">
                          {name}
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {talent.promo || 'Promotion 2026'} · ODC-2026-{shortCode}
                        </p>
                        {talent.is_bilingual && (
                          <span className="inline-block mt-1.5 px-2 py-0.5 text-[11px] font-bold rounded bg-gray-100 text-gray-700">
                            FR / EN
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-gray-700 line-clamp-2">
                      {talent.bio || 'Talent formé au sein de Orange Digital Center.'}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-orange-50 text-[#FF7900] text-xs font-bold">
                      Profil 360°
                    </span>

                    <Link
                      href={`/talent/${encodeURIComponent(String(talent.id))}`}
                      className="text-xs font-extrabold text-gray-900 hover:text-[#FF7900] transition"
                    >
                      Voir le profil →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && totalPages > 1 && (
          <nav
            aria-label="Pagination des talents"
            className="pt-4 flex items-center justify-center gap-1.5 flex-wrap"
          >
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 disabled:opacity-40 hover:border-gray-900 transition"
            >
              Précédent
            </button>

            {getVisiblePages(safePage, totalPages).map((item, idx) =>
              item === 'ellipsis' ? (
                <span key={`ellipsis-${idx}`} className="px-2 text-xs text-gray-400">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCurrentPage(item)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition ${
                    safePage === item
                      ? 'bg-[#FF7900] text-white'
                      : 'border border-gray-200 text-gray-700 hover:border-gray-900'
                  }`}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 disabled:opacity-40 hover:border-gray-900 transition"
            >
              Suivant
            </button>
          </nav>
        )}
      </main>

      <ExcelImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={handleImportSuccess}
      />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <p className="text-sm text-gray-600 font-medium">Chargement de la recherche...</p>
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}