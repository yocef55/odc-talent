'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import ExcelImportModal from '@/components/ExcelImportModal';

export interface TalentProfile {
  id: string | number;
  full_name: string;
  promo?: string | null;
  bio?: string | null;
  is_bilingual?: boolean | null;
  created_at?: string | null;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function TalentsDashboard() {
  const router = useRouter();
  const [talents, setTalents] = useState<TalentProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPromo, setSelectedPromo] = useState('ALL');

  const fetchTalents = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const { data, error: fetchError } = await supabase
        .from('talents')
        .select('*')
        .order('id', { ascending: false });

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      setTalents(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les talents depuis Supabase.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTalents();
  }, [fetchTalents]);

  const promoOptions = Array.from(
    new Set(
      talents
        .map((t) => (t.promo ? String(t.promo).trim() : ''))
        .filter((p) => p.length > 0)
    )
  );

  const filteredTalents = talents.filter((talent) => {
    const matchesPromo =
      selectedPromo === 'ALL' ||
      String(talent.promo || '').trim() === selectedPromo;

    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      String(talent.full_name || '').toLowerCase().includes(q) ||
      String(talent.bio || '').toLowerCase().includes(q) ||
      String(talent.promo || '').toLowerCase().includes(q);

    return matchesPromo && matchesSearch;
  });

  const handleImportSuccess = async () => {
    await fetchTalents();
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">
              Dashboard Talents — Orange Digital Center
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              {talents.length} profil(s) en base ({filteredTalents.length} affiché(s))
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchTalents}
              className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-bold text-gray-700 hover:border-gray-900 transition"
            >
              Actualiser
            </button>
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#FF7900] hover:bg-[#e56d00] text-white text-xs font-bold transition"
            >
              Importer Excel
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-gray-200">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un talent, une compétence ou une bio..."
            className="flex-1 px-3.5 py-2 rounded-lg border border-gray-300 text-xs text-gray-900 focus:outline-none focus:border-[#FF7900]"
          />

          <select
            value={selectedPromo}
            onChange={(e) => setSelectedPromo(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-800 focus:outline-none focus:border-[#FF7900]"
          >
            <option value="ALL">Toutes les promotions</option>
            {promoOptions.map((promo) => (
              <option key={promo} value={promo}>
                {promo}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-xs font-semibold text-gray-500">
              Chargement des talents...
            </div>
          ) : filteredTalents.length === 0 ? (
            <div className="p-8 text-center text-xs font-semibold text-gray-500">
              Aucun talent trouvé. Cliquez sur &laquo; Importer Excel &raquo; pour ajouter des profils.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Nom complet</th>
                    <th className="px-4 py-3">Promotion</th>
                    <th className="px-4 py-3">Bilingue</th>
                    <th className="px-4 py-3">Profil / Bio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredTalents.map((talent) => (
                    <tr key={talent.id} className="hover:bg-orange-50/30">
                      <td className="px-4 py-3 font-bold text-gray-900">
                        {talent.full_name}
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        {talent.promo || '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        {talent.is_bilingual ? 'Oui' : 'Non'}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {talent.bio || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ExcelImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={handleImportSuccess}
      />
    </div>
  );
}