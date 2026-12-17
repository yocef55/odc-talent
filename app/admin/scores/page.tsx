"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import OdcNavbar from "@/components/OdcNavbar";

interface TalentScoreRow {
  id: string;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  telephone?: string | null;
  promo?: string | null;
  tech_score?: number | null;
  tags?: string[] | null;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "";

const supabase = createClient(supabaseUrl, supabaseAnonKey);

function computeLevel(score: number | null | undefined): string {
  if (typeof score !== "number" || Number.isNaN(score)) {
    return "Non évalué";
  }
  if (score >= 85) return "Expert";
  if (score >= 65) return "Avancé";
  if (score >= 40) return "Intermédiaire";
  return "Débutant";
}

function levelBadgeClass(level: string): string {
  switch (level) {
    case "Expert":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "Avancé":
      return "bg-orange-100 text-[#FF7900] border-orange-200";
    case "Intermédiaire":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "Débutant":
      return "bg-slate-100 text-slate-700 border-slate-200";
    default:
      return "bg-gray-100 text-gray-500 border-gray-200";
  }
}

export default function AdminScoresPage() {
  const [rows, setRows] = useState<TalentScoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("ALL");
  const [sortBy, setSortBy] = useState<"score_desc" | "name_asc">("score_desc");

  const loadScores = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const { data, error: dbErr } = await supabase
        .from("talents")
        .select("*")
        .range(0, 4999);

      if (dbErr) {
        throw new Error(dbErr.message);
      }

      setRows(Array.isArray(data) ? (data as TalentScoreRow[]) : []);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Impossible de charger les scores."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScores();
  }, [loadScores]);

  const enriched = useMemo(() => {
    return rows.map((r) => {
      const numericScore =
        typeof r.tech_score === "number" && !Number.isNaN(r.tech_score)
          ? r.tech_score
          : null;
      const level = computeLevel(numericScore);
      const contact = r.email || r.phone || r.telephone || "—";
      return {
        ...r,
        numericScore,
        level,
        contact,
      };
    });
  }, [rows]);

  const stats = useMemo(() => {
    const evaluated = enriched.filter((item) => item.numericScore !== null);
    const avg =
      evaluated.length > 0
        ? Math.round(
            evaluated.reduce((acc, item) => acc + (item.numericScore || 0), 0) /
              evaluated.length
          )
        : 0;
    return {
      total: enriched.length,
      evaluatedCount: evaluated.length,
      averageScore: avg,
    };
  }, [enriched]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = enriched.filter((item) => {
      if (selectedLevel !== "ALL" && item.level !== selectedLevel) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.full_name || "").toLowerCase().includes(q) ||
        String(item.contact || "").toLowerCase().includes(q) ||
        String(item.promo || "").toLowerCase().includes(q) ||
        item.level.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") {
        return String(a.full_name || "").localeCompare(
          String(b.full_name || ""),
          "fr"
        );
      }
      const scoreA = a.numericScore ?? -1;
      const scoreB = b.numericScore ?? -1;
      return scoreB - scoreA;
    });
  }, [enriched, query, selectedLevel, sortBy]);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <OdcNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <span className="px-2.5 py-1 rounded bg-orange-50 text-[#FF7900] text-xs font-extrabold">
              Suivi Administration ODC
            </span>
            <h1 className="text-2xl font-extrabold text-gray-900 mt-2">
              Scores &amp; Niveaux des Apprenants
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Résultats en temps réel après passage du test par email ou téléphone.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadScores}
              className="px-4 py-2 rounded-lg border border-gray-300 bg-white hover:border-gray-900 text-xs font-bold text-gray-800 transition"
            >
              Actualiser
            </button>
            <Link
              href="/test"
              className="px-4 py-2 rounded-lg bg-[#FF7900] hover:bg-[#e56d00] text-white text-xs font-bold transition"
            >
              Lien du test apprenant →
            </Link>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-gray-200">
            <p className="text-xs font-semibold text-gray-500">Total apprenants</p>
            <p className="text-3xl font-black text-gray-900 mt-1">{stats.total}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-gray-200">
            <p className="text-xs font-semibold text-gray-500">Tests complétés</p>
            <p className="text-3xl font-black text-[#FF7900] mt-1">
              {stats.evaluatedCount}
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-gray-200">
            <p className="text-xs font-semibold text-gray-500">Score moyen</p>
            <p className="text-3xl font-black text-gray-900 mt-1">
              {stats.averageScore} <span className="text-sm font-bold text-gray-400">/ 100</span>
            </p>
          </div>
        </div>

        {/* Filtres */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 flex flex-col md:flex-row gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, email, téléphone ou promotion..."
            className="flex-1 px-4 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:border-[#FF7900]"
          />

          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-800 focus:outline-none focus:border-[#FF7900]"
          >
            <option value="ALL">Tous les niveaux</option>
            <option value="Expert">Expert (85–100)</option>
            <option value="Avancé">Avancé (65–84)</option>
            <option value="Intermédiaire">Intermédiaire (40–64)</option>
            <option value="Débutant">Débutant (0–39)</option>
            <option value="Non évalué">Non évalué</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "score_desc" | "name_asc")
            }
            className="px-3.5 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-800 focus:outline-none focus:border-[#FF7900]"
          >
            <option value="score_desc">Tri : Score décroissant</option>
            <option value="name_asc">Tri : Nom (A → Z)</option>
          </select>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
            {error}
          </div>
        )}

        {/* Tableau */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-10 text-center text-xs font-semibold text-gray-500">
              Chargement des scores des apprenants...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-10 text-center text-xs font-semibold text-gray-500">
              Aucun apprenant ne correspond aux critères sélectionnés.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold">
                  <tr>
                    <th className="px-4 py-3.5">Apprenant</th>
                    <th className="px-4 py-3.5">Email / Téléphone</th>
                    <th className="px-4 py-3.5">Promotion</th>
                    <th className="px-4 py-3.5">Score</th>
                    <th className="px-4 py-3.5">Niveau</th>
                    <th className="px-4 py-3.5 text-right">Profil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredRows.map((item) => (
                    <tr key={item.id} className="hover:bg-orange-50/30">
                      <td className="px-4 py-3.5 font-extrabold text-gray-900">
                        {item.full_name || "Talent ODC"}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-gray-600">
                        {item.contact}
                      </td>
                      <td className="px-4 py-3.5 text-gray-700">
                        {item.promo || "Promotion 2026"}
                      </td>
                      <td className="px-4 py-3.5 font-black text-gray-900 tabular-nums">
                        {item.numericScore !== null
                          ? `${item.numericScore} / 100`
                          : "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${levelBadgeClass(
                            item.level
                          )}`}
                        >
                          {item.level}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/talent/${encodeURIComponent(String(item.id))}`}
                          className="font-bold text-[#FF7900] hover:underline"
                        >
                          Voir 360° →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}