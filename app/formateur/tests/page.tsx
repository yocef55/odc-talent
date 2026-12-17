"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import * as XLSX from "xlsx";
import OdcNavbar from "@/components/OdcNavbar";
import ExcelImportModal from "@/components/ExcelImportModal";

interface TalentProfile {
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
  score?: number | null;
  level?: string | null;
  category?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

interface CreatedAssessment {
  id: string;
  code: string;
  title: string;
  theme: string;
  created_at: string;
  allowed_talent_ids?: string[] | null;
}

interface SubmissionRow {
  id: string;
  assessment_id: string;
  talent_id: string;
  score: number;
  level: string;
  correct_count: number;
  total_questions: number;
  submitted_at: string;
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
);

const THEMES = [
  "Python",
  "Java",
  "Design",
  "JavaScript / React",
  "SQL & Data",
];

function formatFieldLabel(key: string): string {
  const labels: Record<string, string> = {
    id: "Identifiant (ID)",
    full_name: "Nom complet",
    first_name: "Prénom",
    last_name: "Nom de famille",
    gender: "Genre",
    age_range: "Tranche d'âge",
    socio_category: "Catégorie socio-professionnelle",
    university: "Université / Établissement",
    specialty: "Spécialité / Filière",
    email: "Adresse e-mail",
    phone: "Téléphone",
    location: "Lieu",
    promo: "Promotion / Cohorte",
    city: "Ville",
    skills: "Compétences",
    score: "Score global",
    level: "Niveau global",
    category: "Catégorie",
    created_at: "Date d'inscription",
    updated_at: "Dernière mise à jour",
  };
  if (labels[key]) return labels[key];
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatFieldValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(", ") : "—";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  if (key.endsWith("_at") && typeof value === "string") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString("fr-FR");
    }
  }
  return String(value);
}

export default function TrainerTestsPage() {
  const [trainerName, setTrainerName] = useState("");
  const [theme, setTheme] = useState("Java");
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState("Intermédiaire");
  const [questionCount, setQuestionCount] = useState(5);

  const [talents, setTalents] = useState<TalentProfile[]>([]);
  const [searchTalent, setSearchTalent] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [createdList, setCreatedList] = useState<CreatedAssessment[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [selectedAssessmentFilter, setSelectedAssessmentFilter] =
    useState<string>("all");
  const [resultSearch, setResultSearch] = useState("");
  const [loadingResults, setLoadingResults] = useState(false);

  const [zoomedTalentId, setZoomedTalentId] = useState<string | null>(null);
  const [fetchedTalentDetail, setFetchedTalentDetail] =
    useState<TalentProfile | null>(null);
  const [loadingZoomedTalent, setLoadingZoomedTalent] = useState(false);

  const loadResults = async () => {
    setLoadingResults(true);
    const timer = setTimeout(() => {
      setLoadingResults(false);
    }, 8000);

    try {
      const [{ data: subData }, { data: aData }, { data: tData }] =
        await Promise.all([
          supabase
            .from("assessment_submissions")
            .select(
              "id, assessment_id, talent_id, score, level, correct_count, total_questions, submitted_at"
            )
            .order("submitted_at", { ascending: false })
            .limit(500),
          supabase
            .from("assessments")
            .select("id, code, title, theme, created_at, allowed_talent_ids")
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("talents")
            .select("*")
            .order("full_name", { ascending: true })
            .range(0, 9999),
        ]);

      if (Array.isArray(subData)) setSubmissions(subData as SubmissionRow[]);
      if (Array.isArray(aData)) setCreatedList(aData as CreatedAssessment[]);
      if (Array.isArray(tData)) setTalents(tData as TalentProfile[]);
    } catch {
      // Arrêt propre même en cas d'erreur réseau
    } finally {
      clearTimeout(timer);
      setLoadingResults(false);
    }
  };

  useEffect(() => {
    loadResults();
  }, []);

  const talentMap = useMemo(() => {
    const map = new Map<string, TalentProfile>();
    for (const t of talents) {
      map.set(String(t.id), t);
    }
    return map;
  }, [talents]);

  const openTalentZoom = async (talentId: string) => {
    const cleanId = String(talentId);
    setZoomedTalentId(cleanId);
    const localMatch = talentMap.get(cleanId) || null;
    setFetchedTalentDetail(localMatch);

    setLoadingZoomedTalent(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setLoadingZoomedTalent(false);
    }, 6000);

    try {
      const res = await fetch(
        `/api/talent/profile?id=${encodeURIComponent(cleanId)}`,
        { cache: "no-store", signal: controller.signal }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.talent) {
          setFetchedTalentDetail(json.talent as TalentProfile);
        }
      }
    } catch {
      // Garde localMatch ou s'arrête proprement
    } finally {
      clearTimeout(timer);
      setLoadingZoomedTalent(false);
    }
  };

  const assessmentMap = useMemo(() => {
    const map = new Map<string, CreatedAssessment>();
    for (const a of createdList) {
      map.set(String(a.id), a);
    }
    return map;
  }, [createdList]);

  const enrichedResults = useMemo(() => {
    const q = resultSearch.trim().toLowerCase();

    return submissions
      .map((sub) => {
        const assessment = assessmentMap.get(String(sub.assessment_id));
        const talent = talentMap.get(String(sub.talent_id));
        return {
          ...sub,
          assessmentTitle: assessment?.title || "Évaluation",
          assessmentTheme: assessment?.theme || "—",
          assessmentCode: assessment?.code || "—",
          talentName:
            talent?.full_name ||
            talent?.email ||
            talent?.phone ||
            `Apprenant #${String(sub.talent_id).slice(0, 8)}`,
          talentEmail: talent?.email || "—",
          talentPhone: talent?.phone || "—",
          talentPromo: talent?.promo || "—",
          talentCity: talent?.city || talent?.location || "—",
        };
      })
      .filter((row) => {
        if (
          selectedAssessmentFilter !== "all" &&
          String(row.assessment_id) !== selectedAssessmentFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          row.talentName.toLowerCase().includes(q) ||
          row.talentEmail.toLowerCase().includes(q) ||
          row.talentPhone.toLowerCase().includes(q) ||
          row.talentPromo.toLowerCase().includes(q) ||
          row.talentCity.toLowerCase().includes(q) ||
          row.assessmentTitle.toLowerCase().includes(q) ||
          row.assessmentTheme.toLowerCase().includes(q) ||
          row.level.toLowerCase().includes(q)
        );
      });
  }, [
    submissions,
    assessmentMap,
    talentMap,
    selectedAssessmentFilter,
    resultSearch,
  ]);

  const averageScore = useMemo(() => {
    if (enrichedResults.length === 0) return 0;
    const sum = enrichedResults.reduce(
      (acc, r) => acc + Number(r.score || 0),
      0
    );
    return Math.round(sum / enrichedResults.length);
  }, [enrichedResults]);

  const zoomedTalentSubmissions = useMemo(() => {
    if (!zoomedTalentId) return [];
    return submissions
      .filter((s) => String(s.talent_id) === String(zoomedTalentId))
      .map((s) => {
        const a = assessmentMap.get(String(s.assessment_id));
        return {
          ...s,
          assessmentTitle: a?.title || "Évaluation",
          assessmentTheme: a?.theme || "—",
          assessmentCode: a?.code || "—",
        };
      });
  }, [zoomedTalentId, submissions, assessmentMap]);

  const filteredTalents = useMemo(() => {
    const q = searchTalent.trim().toLowerCase();
    if (!q) return talents;
    return talents.filter(
      (t) =>
        String(t.full_name || "").toLowerCase().includes(q) ||
        String(t.email || "").toLowerCase().includes(q) ||
        String(t.phone || "").toLowerCase().includes(q) ||
        String(t.promo || "").toLowerCase().includes(q) ||
        String(t.city || t.location || "").toLowerCase().includes(q)
    );
  }, [talents, searchTalent]);

  const toggleTalent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredTalents.map((t) => String(t.id));
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      setGenerating(true);
      const res = await fetch("/api/assessments/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainerName: trainerName.trim(),
          theme: theme.trim(),
          title: title.trim() || `Évaluation ${theme.trim()} — ${level}`,
          level,
          questionCount,
          allowedTalentIds: selectedIds,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success || !json.assessment) {
        throw new Error(json.error || "Impossible de générer le test.");
      }

      setCreatedList((prev) => [json.assessment, ...prev]);
      setTitle("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur de génération.");
    } finally {
      setGenerating(false);
    }
  };

  const getShareUrl = (code: string) => {
    if (typeof window === "undefined") return `/test/${code}`;
    return `${window.location.origin}/test/${code}`;
  };

  const copyLink = async (code: string) => {
    await navigator.clipboard.writeText(getShareUrl(code));
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleExportExcel = () => {
    const rowsToExport = enrichedResults.map((r) => ({
      Apprenant: r.talentName,
      Email: r.talentEmail,
      Telephone: r.talentPhone,
      Promotion: r.talentPromo,
      Ville_Lieu: r.talentCity,
      Test: r.assessmentTitle,
      Theme: r.assessmentTheme,
      Code_Lien: r.assessmentCode,
      Score_Sur_100: r.score,
      Bonnes_Reponses: `${r.correct_count}/${r.total_questions}`,
      Niveau: r.level,
      Date_Soumission: r.submitted_at
        ? new Date(r.submitted_at).toLocaleString("fr-FR")
        : "—",
    }));

    const ws = XLSX.utils.json_to_sheet(rowsToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Resultats");
    XLSX.writeFile(wb, "resultats_evaluations_odc.xlsx");
  };

  return (
    <div className="min-h-screen bg-gray-50 text-black">
      <OdcNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="bg-white p-6 border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="px-2.5 py-1 bg-[#FF7900] text-black text-xs font-bold">
              Espace Formateur ODC
            </span>
            <h1 className="text-2xl font-bold text-black mt-2">
              Générateur automatique de tests &amp; Résultats
            </h1>
            <p className="text-xs text-gray-600 mt-1">
              Générez un lien unique par test, consultez chaque participant et zoomez sur son profil complet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="#resultats-apprenants"
              className="px-4 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] text-black text-xs font-bold rounded-none transition"
            >
              Voir les résultats ({submissions.length})
            </a>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="px-4 py-2.5 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none transition cursor-pointer"
            >
              + Importer bénéficiaires (Excel)
            </button>
          </div>
        </div>

        <form
          onSubmit={handleGenerate}
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          <div className="bg-white p-6 border border-gray-200 space-y-4">
            <h2 className="text-base font-bold text-black">
              1. Paramètres du test IA
            </h2>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Thématique (Design, Java, Python, etc.)
              </label>
              <input
                type="text"
                list="themes-suggestions"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder="ex: Java, Python, Design..."
                className="w-full px-3.5 py-2.5 border border-gray-300 text-xs font-bold text-black rounded-none"
              />
              <datalist id="themes-suggestions">
                {THEMES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Titre de l&apos;évaluation
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`ex: Test fin de module ${theme}`}
                className="w-full px-3.5 py-2.5 border border-gray-300 text-xs text-black rounded-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Niveau cible
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 text-xs font-bold text-black rounded-none bg-white"
                >
                  <option value="Débutant">Débutant</option>
                  <option value="Intermédiaire">Intermédiaire</option>
                  <option value="Avancé">Avancé</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Nombre de questions
                </label>
                <input
                  type="number"
                  min={3}
                  max={15}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-gray-300 text-xs font-bold text-black rounded-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Formateur
              </label>
              <input
                type="text"
                value={trainerName}
                onChange={(e) => setTrainerName(e.target.value)}
                placeholder="Nom du formateur"
                className="w-full px-3.5 py-2.5 border border-gray-300 text-xs text-black rounded-none"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-300 text-xs font-bold text-red-800 rounded-none">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full py-3.5 px-5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-black text-xs font-bold rounded-none transition"
            >
              {generating
                ? "Génération automatique par IA..."
                : "Générer un nouveau test avec lien unique →"}
            </button>
          </div>

          <div className="bg-white p-6 border border-gray-200 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-black">
                2. Bénéficiaires de la session ({selectedIds.length} sélectionnés)
              </h2>
              <div className="flex items-center gap-3 text-xs font-bold">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="text-black underline hover:text-[#FF7900]"
                >
                  Tout cocher
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="text-gray-600 underline"
                  >
                    Réinitialiser
                  </button>
                )}
              </div>
            </div>

            <p className="text-[11px] text-gray-600">
              Si aucun bénéficiaire n&apos;est coché, tout bénéficiaire présent dans la base (email ou téléphone) pourra passer le test via le lien.
            </p>

            <input
              type="text"
              value={searchTalent}
              onChange={(e) => setSearchTalent(e.target.value)}
              placeholder="Filtrer par nom, email, téléphone, lieu ou promotion..."
              className="w-full px-3.5 py-2 border border-gray-300 text-xs text-black rounded-none"
            />

            <div className="max-h-72 overflow-y-auto divide-y divide-gray-200 border border-gray-200">
              {filteredTalents.map((t) => {
                const tid = String(t.id);
                const checked = selectedIds.includes(tid);
                return (
                  <label
                    key={tid}
                    className="flex items-center justify-between gap-3 p-2.5 hover:bg-orange-50/50 cursor-pointer text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTalent(tid)}
                        className="accent-[#FF7900]"
                      />
                      <div>
                        <p className="font-bold text-black">
                          {t.full_name || t.email || t.phone || "Bénéficiaire"}
                        </p>
                        <p className="text-[11px] text-gray-600">
                          {[t.email, t.phone, t.promo, t.location || t.city]
                            .filter(Boolean)
                            .join(" · ") || "ODC"}
                        </p>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </form>

        <div className="bg-white p-6 border border-gray-200 space-y-4">
          <h2 className="text-base font-bold text-black">
            Liens uniques générés à partager
          </h2>

          {createdList.length === 0 ? (
            <p className="text-xs text-gray-600">
              Aucun test généré pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-gray-200">
              {createdList.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <span className="px-2 py-0.5 bg-[#FF7900] text-black text-[11px] font-bold mr-2">
                      {item.theme}
                    </span>
                    <span className="text-xs font-bold text-black">
                      {item.title}
                    </span>
                    <p className="text-xs font-mono text-gray-800 mt-1">
                      {getShareUrl(item.code)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAssessmentFilter(String(item.id));
                        document
                          .getElementById("resultats-apprenants")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="px-3.5 py-2 bg-[#FF7900] hover:bg-[#e56d00] text-black text-xs font-bold rounded-none transition"
                    >
                      Résultats du test
                    </button>
                    <button
                      type="button"
                      onClick={() => copyLink(item.code)}
                      className="px-3.5 py-2 border border-black bg-white hover:bg-gray-100 text-black text-xs font-bold rounded-none transition"
                    >
                      {copiedCode === item.code ? "Lien copié !" : "Copier le lien"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          id="resultats-apprenants"
          className="bg-white p-6 border border-gray-200 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-black">
                Bénéficiaires ayant passé le test &amp; Résultats
              </h2>
              <p className="text-xs text-gray-600 mt-0.5">
                {enrichedResults.length} soumission(s) · Score moyen :{" "}
                <span className="font-bold text-black">{averageScore} / 100</span> · Cliquez sur un nom pour zoomer sur son profil complet.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadResults}
                disabled={loadingResults}
                className="px-3.5 py-2 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none transition"
              >
                {loadingResults ? "Actualisation..." : "Actualiser"}
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={enrichedResults.length === 0}
                className="px-4 py-2 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-40 text-black text-xs font-bold rounded-none transition"
              >
                Exporter Excel
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-black mb-1">
                Filtrer par test / lien
              </label>
              <select
                value={selectedAssessmentFilter}
                onChange={(e) => setSelectedAssessmentFilter(e.target.value)}
                className="w-full px-3.5 py-2 border border-gray-300 text-xs font-bold text-black bg-white rounded-none"
              >
                <option value="all">Tous les tests</option>
                {createdList.map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.title} ({a.theme} — {a.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-black mb-1">
                Rechercher un bénéficiaire
              </label>
              <input
                type="text"
                value={resultSearch}
                onChange={(e) => setResultSearch(e.target.value)}
                placeholder="Nom, email, téléphone, promotion, lieu ou niveau..."
                className="w-full px-3.5 py-2 border border-gray-300 text-xs text-black rounded-none"
              />
            </div>
          </div>

          {enrichedResults.length === 0 ? (
            <p className="text-xs text-gray-600 py-4">
              Aucune soumission trouvée pour ce filtre.
            </p>
          ) : (
            <div className="overflow-x-auto border border-gray-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-gray-100 border-b border-gray-200 text-black font-bold">
                  <tr>
                    <th className="p-3">Bénéficiaire</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3">Test</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Niveau</th>
                    <th className="p-3">Date</th>
                    <th className="p-3 text-right">Profil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {enrichedResults.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => openTalentZoom(String(r.talent_id))}
                          className="font-bold text-black underline hover:text-[#FF7900] text-left"
                        >
                          {r.talentName}
                        </button>
                        <p className="text-[11px] text-gray-600">
                          {[r.talentPromo, r.talentCity !== "—" ? r.talentCity : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </td>
                      <td className="p-3 text-gray-800">
                        <p>{r.talentEmail}</p>
                        <p className="text-[11px] text-gray-600">{r.talentPhone}</p>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 bg-[#FF7900] text-black text-[10px] font-bold mr-1.5">
                          {r.assessmentTheme}
                        </span>
                        <span className="font-bold text-black">
                          {r.assessmentTitle}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-black">
                        {r.score} / 100{" "}
                        <span className="text-[11px] font-normal text-gray-600">
                          ({r.correct_count}/{r.total_questions})
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="px-2.5 py-1 bg-black text-white text-[11px] font-bold">
                          {r.level}
                        </span>
                      </td>
                      <td className="p-3 text-gray-600 whitespace-nowrap">
                        {r.submitted_at
                          ? new Date(r.submitted_at).toLocaleString("fr-FR", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </td>
                      <td className="p-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openTalentZoom(String(r.talent_id))}
                          className="px-3 py-1.5 bg-[#FF7900] hover:bg-[#e56d00] text-black text-[11px] font-bold rounded-none transition"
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
      </main>

      {zoomedTalentId && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setZoomedTalentId(null)}
        >
          <div
            className="bg-white w-full max-w-3xl max-h-[90vh] overflow-y-auto border border-black shadow-2xl p-6 space-y-6 rounded-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4">
              <div>
                <span className="px-2.5 py-1 bg-[#FF7900] text-black text-[11px] font-bold">
                  Zoom Profil Bénéficiaire
                </span>
                <h3 className="text-xl font-bold text-black mt-1.5">
                  {fetchedTalentDetail?.full_name ||
                    fetchedTalentDetail?.email ||
                    fetchedTalentDetail?.phone ||
                    `Bénéficiaire #${zoomedTalentId}`}
                </h3>
                <p className="text-xs text-gray-600 mt-0.5">
                  Toutes les informations enregistrées dans la fiche bénéficiaire et l&apos;historique de ses tests.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setZoomedTalentId(null)}
                className="px-3 py-1.5 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none"
              >
                Fermer ✕
              </button>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Informations complètes du profil
              </h4>

              {loadingZoomedTalent && !fetchedTalentDetail ? (
                <p className="text-xs text-gray-600 font-semibold">
                  Chargement du profil complet...
                </p>
              ) : !fetchedTalentDetail ? (
                <p className="text-xs text-red-700 font-bold">
                  Fiche détaillée introuvable dans la table talents (ID : {zoomedTalentId}).
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(fetchedTalentDetail)
                    .filter(([key]) => key !== "id")
                    .map(([key, val]) => (
                      <div
                        key={key}
                        className="p-3 border border-gray-200 bg-gray-50"
                      >
                        <p className="text-[11px] font-bold text-gray-600">
                          {formatFieldLabel(key)}
                        </p>
                        <p className="text-xs font-bold text-black mt-0.5 break-words">
                          {formatFieldValue(key, val)}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Historique des tests ({zoomedTalentSubmissions.length})
              </h4>

              {zoomedTalentSubmissions.length === 0 ? (
                <p className="text-xs text-gray-600">
                  Aucun test soumis pour ce bénéficiaire.
                </p>
              ) : (
                <div className="border border-gray-200 divide-y divide-gray-200">
                  {zoomedTalentSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="px-2 py-0.5 bg-[#FF7900] text-black text-[10px] font-bold mr-2">
                          {sub.assessmentTheme}
                        </span>
                        <span className="font-bold text-black">
                          {sub.assessmentTitle}
                        </span>
                      </div>
                      <div className="font-bold text-black shrink-0">
                        {sub.score} / 100 ·{" "}
                        <span className="px-2 py-0.5 bg-black text-white text-[10px]">
                          {sub.level}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showImportModal && (
        <ExcelImportModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          onSuccess={() => {
            setShowImportModal(false);
            loadResults();
          }}
        />
      )}
    </div>
  );
}