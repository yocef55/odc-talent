"use client";

import React, { useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import OdcNavbar from "@/components/OdcNavbar";

interface MatchedTalent {
  id: string;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  gender?: string | null;
  age_range?: string | null;
  socio_category?: string | null;
  university?: string | null;
  specialty?: string | null;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  promo?: string | null;
  city?: string | null;
  skills?: string[] | string | null;
  qualified_role?: string | null;
  best_test_score?: number | null;
  best_test_level?: string | null;
  matched_keywords: string[];
  relevance_score: number;
  [key: string]: unknown;
}

const QUICK_PROMPTS = [
  "Talents full stack ou front end qui maîtrisent React",
  "Développeurs Front End React",
  "Profils Back End validés",
  "Talents Full Stack",
];

const EXCLUDED_EXTRA_KEYS = new Set([
  "id",
  "profile_id",
  "avatar_url",
  "updated_at",
  "full_name",
  "first_name",
  "last_name",
  "email",
  "phone",
  "university",
  "specialty",
  "location",
  "city",
  "promo",
  "skills",
  "qualified_role",
  "best_test_score",
  "best_test_level",
  "matched_keywords",
  "relevance_score",
]);

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return (
      trimmed === "" ||
      trimmed === "—" ||
      trimmed === "-" ||
      trimmed.toLowerCase() === "null"
    );
  }
  if (Array.isArray(value)) {
    return value.filter((item) => !isEmptyValue(item)).length === 0;
  }
  if (typeof value === "object") {
    return Object.keys(value as Record<string, unknown>).length === 0;
  }
  return false;
}

function parseSkillsList(skills: string[] | string | null | undefined): string[] {
  if (!skills) return [];
  if (Array.isArray(skills)) {
    return skills.map((s) => String(s).trim()).filter(Boolean);
  }
  return String(skills)
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatSkills(skills: string[] | string | null | undefined): string {
  const list = parseSkillsList(skills);
  return list.length ? list.join(", ") : "—";
}

function formatFieldLabel(key: string): string {
  const labels: Record<string, string> = {
    gender: "Genre",
    age_range: "Tranche d'âge",
    socio_category: "Catégorie socio-professionnelle",
    bio: "Présentation / Bio",
    is_bilingual: "Bilingue",
    attendance_rate: "Taux d'assiduité",
    tags: "Tags",
    tech_score: "Score Technique",
    design_score: "Score Design",
    pitch_score: "Score Pitch",
    lang_score: "Score Langues",
    video_pitch_url: "Vidéo Pitch",
    video_url: "Vidéo",
    created_at: "Date d'inscription",
  };
  if (labels[key]) return labels[key];
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatExtraFieldValue(key: string, value: unknown): string {
  if (typeof value === "boolean") {
    if (key === "is_bilingual") return value ? "Oui (Bilingue)" : "Non";
    return value ? "Oui" : "Non";
  }
  if (key === "attendance_rate" || key.endsWith("_score")) {
    return `${value}%`;
  }
  if (key === "created_at" && typeof value === "string") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
    }
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim())
      .filter(Boolean)
      .join(", ");
  }
  if (typeof value === "object" && value !== null) {
    return JSON.stringify(value);
  }
  return String(value).trim();
}

export default function TalentSearchPage() {
  const [prompt, setPrompt] = useState(
    "Je cherche des talents full stack ou front end qui maîtrisent React"
  );
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [results, setResults] = useState<MatchedTalent[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [zoomedTalent, setZoomedTalent] = useState<MatchedTalent | null>(null);

  const runSearch = async (queryText: string) => {
    const cleanPrompt = queryText.trim();
    if (!cleanPrompt) {
      setError("Veuillez saisir un prompt de recherche.");
      return;
    }

    setError("");
    setHasSearched(true);
    setSearching(true);

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setSearching(false);
    }, 10000);

    try {
      const res = await fetch("/api/talent/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: cleanPrompt }),
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erreur lors de la recherche.");
      }

      setSummary(json.summary || "");
      setKeywords(Array.isArray(json.keywords) ? json.keywords : []);
      setResults(Array.isArray(json.talents) ? json.talents : []);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Impossible d'exécuter la recherche."
      );
      setResults([]);
    } finally {
      clearTimeout(timer);
      setSearching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(prompt);
  };

  const handleExportExcel = () => {
    const rows = results.map((t) => ({
      Nom_Complet: t.full_name || "—",
      Profil_Qualifie: t.qualified_role || "—",
      Email: t.email || "—",
      Telephone: t.phone || "—",
      Specialite_Initiale: t.specialty || "—",
      Competences_Validees: formatSkills(t.skills),
      Universite: t.university || "—",
      Lieu_Ville: t.location || t.city || "—",
      Meilleur_Score_Test:
        t.best_test_score !== null && t.best_test_score !== undefined
          ? `${t.best_test_score}/100`
          : "—",
      Niveau_Test: t.best_test_level || "—",
      Pertinence: t.relevance_score,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Talents_Qualifies");
    XLSX.writeFile(wb, "recherche_talents_admin.xlsx");
  };

  const zoomedSkills = zoomedTalent ? parseSkillsList(zoomedTalent.skills) : [];
  const zoomedMatchedKeywords = zoomedTalent?.matched_keywords?.filter(Boolean) ?? [];
  const zoomedCityOrLocation = zoomedTalent
    ? [zoomedTalent.city, zoomedTalent.location]
        .filter((v): v is string => Boolean(v && v.trim()))
        .filter((v, idx, arr) => arr.indexOf(v) === idx)
        .join(" · ")
    : "";

  const zoomedContactItems = zoomedTalent
    ? [
        { label: "Adresse e-mail", value: zoomedTalent.email, type: "email" as const },
        { label: "Téléphone", value: zoomedTalent.phone, type: "phone" as const },
        { label: "Promotion / Cohorte", value: zoomedTalent.promo, type: "text" as const },
        { label: "Université / Établissement", value: zoomedTalent.university, type: "text" as const },
        { label: "Ville / Lieu", value: zoomedCityOrLocation, type: "text" as const },
      ].filter((item) => !isEmptyValue(item.value))
    : [];

  const zoomedExtraEntries = zoomedTalent
    ? Object.entries(zoomedTalent).filter(
        ([key, val]) => !EXCLUDED_EXTRA_KEYS.has(key) && !isEmptyValue(val)
      )
    : [];

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-black">
      <OdcNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white p-6 border border-gray-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 bg-[#FF7900] text-black text-xs font-bold">
              Espace Admin — Qualification &amp; Matching
            </span>
            <h1 className="text-2xl font-bold text-black mt-2">
              Recherche de talents par prompt
            </h1>
            <p className="text-xs text-gray-600 mt-1">
              Retrouve les bénéficiaires classés selon leurs tests réussis (Front End React, Back End, Full Stack) et leurs compétences.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/talent/import"
              className="px-4 py-2.5 border border-black bg-white hover:bg-gray-100 text-black text-xs font-bold rounded-none transition"
            >
              + Importer bénéficiaires
            </Link>
            <Link
              href="/formateur/tests"
              className="px-4 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] text-black text-xs font-bold rounded-none transition"
            >
              Tests &amp; Résultats →
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white p-6 border border-gray-300 space-y-4"
        >
          <label className="block text-xs font-bold text-black">
            Prompt de recherche Admin
          </label>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex: Trouve des talents full stack ou front end qui maîtrisent React..."
            className="w-full px-4 py-3 border border-gray-300 bg-white text-sm text-black rounded-none focus:outline-none focus:border-black"
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-gray-600">
              Prompts rapides :
            </span>
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => {
                  setPrompt(qp);
                  runSearch(qp);
                }}
                className="px-3 py-1.5 border border-gray-300 hover:border-black bg-white hover:bg-gray-100 text-[11px] font-bold text-black rounded-none transition cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-3 bg-gray-100 border border-black text-xs font-bold text-black rounded-none">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={searching}
            className="px-6 py-3.5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-black text-xs font-bold rounded-none transition cursor-pointer"
          >
            {searching ? "Analyse du prompt et recherche..." : "Lancer la recherche →"}
          </button>
        </form>

        {hasSearched && (
          <div className="bg-white p-6 border border-gray-300 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-black">
                  Talents correspondants ({results.length})
                </h2>
                {summary && (
                  <p className="text-xs text-gray-600 mt-0.5">{summary}</p>
                )}
                {keywords.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {keywords.map((kw, idx) => (
                      <span
                        key={`${kw}-${idx}`}
                        className={
                          idx < 8
                            ? "px-2 py-0.5 bg-[#FF7900] text-black text-[10px] font-bold"
                            : "px-2 py-0.5 bg-gray-100 border border-gray-300 text-black text-[10px] font-bold"
                        }
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={results.length === 0}
                className="px-4 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-40 text-black text-xs font-bold rounded-none transition shrink-0 cursor-pointer"
              >
                Exporter Excel
              </button>
            </div>

            {results.length === 0 ? (
              <p className="text-xs text-gray-600 py-4">
                Aucun talent trouvé pour ce prompt. Assurez-vous qu&apos;un bénéficiaire a réussi un test (score ≥ 65/100) sur le thème correspondant ou que ses compétences/spécialités correspondent.
              </p>
            ) : (
              <div className="overflow-x-auto border border-gray-300">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-gray-100 border-b border-gray-300 text-black font-bold">
                    <tr>
                      <th className="p-3">Talent</th>
                      <th className="p-3">Profil qualifié &amp; Compétences</th>
                      <th className="p-3">Contact</th>
                      <th className="p-3">Test</th>
                      <th className="p-3">Match</th>
                      <th className="p-3 text-right">Profil</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {results.map((t) => (
                      <tr key={t.id} className="hover:bg-gray-50">
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => setZoomedTalent(t)}
                            className="font-bold text-black underline hover:text-[#FF7900] text-left cursor-pointer"
                          >
                            {t.full_name || t.email || t.phone || "Talent"}
                          </button>
                          <p className="text-[11px] text-gray-600">
                            {[t.university, t.location || t.city]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </p>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {t.qualified_role && (
                              <span className="px-2 py-0.5 bg-[#FF7900] text-black text-[10px] font-bold">
                                {t.qualified_role}
                              </span>
                            )}
                            <span className="font-bold text-black">
                              {t.specialty || "—"}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-600 mt-0.5">
                            {formatSkills(t.skills)}
                          </p>
                        </td>
                        <td className="p-3 text-gray-800">
                          <p>{t.email || "—"}</p>
                          <p className="text-[11px] text-gray-600">
                            {t.phone || "—"}
                          </p>
                        </td>
                        <td className="p-3">
                          {t.best_test_score !== null &&
                          t.best_test_score !== undefined ? (
                            <div>
                              <span className="font-bold text-black">
                                {t.best_test_score} / 100
                              </span>
                              {t.best_test_level && (
                                <span className="ml-1.5 px-2 py-0.5 bg-gray-100 border border-gray-300 text-black text-[10px] font-bold">
                                  {t.best_test_level}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-500">—</span>
                          )}
                        </td>
                        <td className="p-3 font-bold text-black">
                          {t.relevance_score} pts
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setZoomedTalent(t)}
                            className="px-3 py-1.5 bg-[#FF7900] hover:bg-[#e56d00] text-black text-[11px] font-bold rounded-none transition cursor-pointer"
                          >
                            Zoom profil
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {zoomedTalent && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setZoomedTalent(null)}
        >
          <div
            className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-black shadow-2xl p-6 space-y-6 rounded-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-300 pb-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 bg-[#FF7900] text-black text-[11px] font-bold uppercase">
                    Profil Talent
                  </span>
                  {zoomedTalent.qualified_role && (
                    <span className="px-2.5 py-0.5 bg-gray-100 border border-gray-300 text-black text-[11px] font-bold">
                      {zoomedTalent.qualified_role}
                    </span>
                  )}
                  {zoomedTalent.best_test_score !== null &&
                    zoomedTalent.best_test_score !== undefined && (
                      <span className="px-2.5 py-0.5 border border-black bg-white text-black text-[11px] font-bold">
                        Test : {zoomedTalent.best_test_score}/100
                        {zoomedTalent.best_test_level
                          ? ` (${zoomedTalent.best_test_level})`
                          : ""}
                      </span>
                    )}
                </div>

                <h3 className="text-2xl font-extrabold text-black">
                  {zoomedTalent.full_name ||
                    [zoomedTalent.first_name, zoomedTalent.last_name]
                      .filter(Boolean)
                      .join(" ") ||
                    zoomedTalent.email ||
                    "Talent"}
                </h3>

                {zoomedTalent.specialty && (
                  <p className="text-xs font-semibold text-gray-600">
                    Spécialité :{" "}
                    <span className="text-black">{zoomedTalent.specialty}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setZoomedTalent(null)}
                className="px-3 py-1.5 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none transition cursor-pointer shrink-0"
              >
                Fermer ✕
              </button>
            </div>

            {zoomedContactItems.length > 0 && (
              <section className="space-y-2.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
                  Coordonnées &amp; Parcours
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {zoomedContactItems.map((item) => (
                    <div
                      key={item.label}
                      className="p-3 bg-gray-50 border border-gray-300"
                    >
                      <p className="text-[10px] font-bold uppercase text-gray-500">
                        {item.label}
                      </p>
                      {item.type === "email" ? (
                        <a
                          href={`mailto:${item.value}`}
                          className="text-xs font-bold text-black underline hover:text-[#FF7900] mt-1 inline-block break-all"
                        >
                          {item.value}
                        </a>
                      ) : item.type === "phone" ? (
                        <a
                          href={`tel:${item.value}`}
                          className="text-xs font-bold text-black underline hover:text-[#FF7900] mt-1 inline-block"
                        >
                          {item.value}
                        </a>
                      ) : (
                        <p className="text-xs font-bold text-black mt-1">
                          {item.value}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(zoomedSkills.length > 0 || zoomedMatchedKeywords.length > 0) && (
              <section className="space-y-3">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
                  Compétences &amp; Matching ({zoomedTalent.relevance_score} pts)
                </h4>

                {zoomedSkills.length > 0 && (
                  <div className="p-3 bg-gray-50 border border-gray-300 space-y-2">
                    <p className="text-[10px] font-bold uppercase text-gray-500">
                      Compétences validées
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {zoomedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 bg-gray-100 border border-gray-300 text-black text-[11px] font-bold"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {zoomedMatchedKeywords.length > 0 && (
                  <div className="p-3 bg-gray-50 border border-gray-300 space-y-2">
                    <p className="text-[10px] font-bold uppercase text-gray-700">
                      Critères correspondants au prompt
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {zoomedMatchedKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 bg-[#FF7900] text-black text-[11px] font-bold"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {zoomedExtraEntries.length > 0 && (
              <section className="space-y-2.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
                  Informations complémentaires
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {zoomedExtraEntries.map(([key, val]) => {
                    const formatted = formatExtraFieldValue(key, val);
                    const isUrl =
                      typeof val === "string" &&
                      /^https?:\/\//i.test(val.trim());

                    return (
                      <div
                        key={key}
                        className="p-3 bg-gray-50 border border-gray-300"
                      >
                        <p className="text-[10px] font-bold uppercase text-gray-500">
                          {formatFieldLabel(key)}
                        </p>
                        {isUrl ? (
                          <a
                            href={String(val).trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#FF7900] underline mt-1 inline-block break-all"
                          >
                            Ouvrir le lien →
                          </a>
                        ) : (
                          <p className="text-xs font-bold text-black mt-1 break-words">
                            {formatted}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}