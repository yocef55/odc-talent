"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import * as XLSX from "xlsx";
import OdcNavbar from "@/components/OdcNavbar";

interface TalentProfile {
  id: string;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  prenom?: string | null;
  nom?: string | null;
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
  talent_email?: string | null;
  full_name?: string | null;
  score: number;
  level: string;
  correct_count: number;
  total_questions: number;
  submitted_at: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    prenom: "Prénom",
    nom: "Nom de famille",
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
  return (
    labels[key] ||
    key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function formatFieldValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.length > 0 ? value.join(", ") : "—";
  if (typeof value === "object") return JSON.stringify(value);
  if (key.endsWith("_at") && typeof value === "string") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString("fr-FR");
  }
  return String(value);
}

function getTalentDisplayName(
  t?: Partial<TalentProfile> | null,
  fallbackEmail?: string | null,
  fallbackFullName?: string | null
): string {
  const first = String(t?.first_name ?? t?.prenom ?? "").trim();
  const last = String(t?.last_name ?? t?.nom ?? "").trim();

  if (first && last) return `${first} ${last}`;
  if (first || last) return first || last;

  const full = String(t?.full_name || fallbackFullName || "").trim();
  if (full) return full;

  const email = String(t?.email || fallbackEmail || "").trim();
  if (email) return email;

  return "";
}

export default function TrainerTestsPage() {
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const [trainerName, setTrainerName] = useState("");
  const [theme, setTheme] = useState("Java");
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState("Intermédiaire");
  const [questionCount, setQuestionCount] = useState(5);

  const [sessionBeneficiaries, setSessionBeneficiaries] = useState<
    TalentProfile[]
  >([]);
  const [searchTalent, setSearchTalent] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [dbTalents, setDbTalents] = useState<TalentProfile[]>([]);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [createdList, setCreatedList] = useState<CreatedAssessment[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [sendingCode, setSendingCode] = useState<string | null>(null);
  const [inviteFeedback, setInviteFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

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
    const timer = setTimeout(() => setLoadingResults(false), 8000);

    try {
      const [{ data: subData }, { data: aData }, { data: tData }] =
        await Promise.all([
          supabase
            .from("assessment_submissions")
            .select("*")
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

      const subs = Array.isArray(subData) ? (subData as SubmissionRow[]) : [];
      const baseTalents = Array.isArray(tData) ? (tData as TalentProfile[]) : [];

      const knownIds = new Set(
        baseTalents.map((t) => String(t.id).trim().toLowerCase())
      );
      const missingIds = Array.from(
        new Set(
          subs
            .map((s) => String(s.talent_id || "").trim())
            .filter(
              (id) => UUID_REGEX.test(id) && !knownIds.has(id.toLowerCase())
            )
        )
      );

      let extraTalents: TalentProfile[] = [];
      if (missingIds.length > 0) {
        const { data: extraData } = await supabase
          .from("talents")
          .select("*")
          .in("id", missingIds);
        if (Array.isArray(extraData)) {
          extraTalents = extraData as TalentProfile[];
        }
      }

      setSubmissions(subs);
      if (Array.isArray(aData)) setCreatedList(aData as CreatedAssessment[]);
      setDbTalents([...baseTalents, ...extraTalents]);
    } finally {
      clearTimeout(timer);
      setLoadingResults(false);
    }
  };

  useEffect(() => {
    loadResults();
  }, []);

  const { talentMap, talentByEmailMap } = useMemo(() => {
    const idMap = new Map<string, TalentProfile>();
    const emailMap = new Map<string, TalentProfile>();

    for (const t of [...dbTalents, ...sessionBeneficiaries]) {
      const idKey = String(t.id).trim().toLowerCase();
      if (idKey) idMap.set(idKey, t);
      const email = String(t.email || "").trim().toLowerCase();
      if (email && (!emailMap.has(email) || UUID_REGEX.test(String(t.id)))) {
        emailMap.set(email, t);
      }
    }
    return { talentMap: idMap, talentByEmailMap: emailMap };
  }, [dbTalents, sessionBeneficiaries]);

  const handleDirectExcelFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setInviteFeedback(null);
    setError("");

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      const parsed: TalentProfile[] = rows
        .map((row, idx) => {
          const norm: Record<string, string> = {};
          for (const [k, v] of Object.entries(row)) {
            norm[k.trim().toLowerCase()] = String(v ?? "").trim();
          }

          const firstName =
            norm.prenom ||
            norm["prénom"] ||
            norm.first_name ||
            norm.firstname ||
            "";
          const lastName = norm.nom || norm.last_name || norm.lastname || "";
          const fullName =
            norm.full_name ||
            norm["nom complet"] ||
            norm.name ||
            `${firstName} ${lastName}`.trim();

          const email = (
            norm.email ||
            norm["e-mail"] ||
            norm.mail ||
            norm["adresse email"] ||
            ""
          ).toLowerCase();

          const phone = norm.telephone || norm["téléphone"] || norm.phone || "";
          const promo = norm.promo || norm.promotion || norm.cohorte || "";
          const location =
            norm.lieu || norm.ville || norm.city || norm.location || "";

          return {
            id: email || phone || `excel-${Date.now()}-${idx}`,
            full_name: fullName || email || phone || `Bénéficiaire ${idx + 1}`,
            first_name: firstName || null,
            last_name: lastName || null,
            email: email || null,
            phone: phone || null,
            promo: promo || null,
            location: location || null,
          };
        })
        .filter((item) => item.email || item.phone || item.full_name);

      setSessionBeneficiaries(parsed);
      setSelectedIds(parsed.map((p) => String(p.id)));
      setInviteFeedback({
        type: "success",
        message: `${parsed.length} bénéficiaire(s) chargé(s) depuis ${file.name}.`,
      });
    } catch {
      setInviteFeedback({
        type: "error",
        message: "Impossible de lire ce fichier Excel/CSV.",
      });
    } finally {
      e.target.value = "";
    }
  };

  const resolveAllowedTalentIds = async (): Promise<string[]> => {
    const chosen = sessionBeneficiaries.filter((b) =>
      selectedIds.includes(String(b.id))
    );
    if (chosen.length === 0) return [];

    const resolvedIds: string[] = [];
    const emailToBeneficiary = new Map<string, TalentProfile>();

    for (const b of chosen) {
      const idStr = String(b.id).trim();
      if (UUID_REGEX.test(idStr)) {
        resolvedIds.push(idStr);
        continue;
      }

      const emailKey = String(b.email || "").trim().toLowerCase();
      const dbMatch = emailKey
        ? dbTalents.find(
            (t) =>
              String(t.email || "").trim().toLowerCase() === emailKey &&
              UUID_REGEX.test(String(t.id))
          )
        : undefined;

      if (dbMatch) {
        resolvedIds.push(String(dbMatch.id));
      } else if (emailKey) {
        emailToBeneficiary.set(emailKey, b);
      }
    }

    const emailsToLookup = Array.from(emailToBeneficiary.keys());
    if (emailsToLookup.length > 0) {
      const { data: existingRows } = await supabase
        .from("talents")
        .select("id, email")
        .in("email", emailsToLookup);

      const foundByEmail = new Map<string, string>();
      for (const row of existingRows || []) {
        if (row.id && row.email && UUID_REGEX.test(String(row.id))) {
          const k = String(row.email).trim().toLowerCase();
          foundByEmail.set(k, String(row.id));
          resolvedIds.push(String(row.id));
        }
      }

      const missingRows = emailsToLookup
        .filter((email) => !foundByEmail.has(email))
        .map((email) => {
          const b = emailToBeneficiary.get(email)!;
          return {
            full_name: getTalentDisplayName(b) || email,
            first_name: b.first_name || null,
            last_name: b.last_name || null,
            email,
            phone: b.phone ? String(b.phone).trim() : null,
            promo: b.promo ? String(b.promo).trim() : null,
            location: b.location ? String(b.location).trim() : null,
          };
        });

      if (missingRows.length > 0) {
        const { data: insertedRows, error: insertError } = await supabase
          .from("talents")
          .insert(missingRows)
          .select("*");

        if (insertError) {
          throw new Error(insertError.message);
        }

        const insertedProfiles = (insertedRows || []) as TalentProfile[];
        for (const row of insertedProfiles) {
          if (row.id && UUID_REGEX.test(String(row.id))) {
            resolvedIds.push(String(row.id));
          }
        }

        if (insertedProfiles.length > 0) {
          setDbTalents((prev) => [...insertedProfiles, ...prev]);
          const insertedByEmail = new Map<string, TalentProfile>();
          for (const row of insertedProfiles) {
            if (row.email) {
              insertedByEmail.set(String(row.email).trim().toLowerCase(), row);
            }
          }
          setSessionBeneficiaries((prev) =>
            prev.map((b) => {
              const k = String(b.email || "").trim().toLowerCase();
              const match = k ? insertedByEmail.get(k) : undefined;
              return match ? { ...b, id: String(match.id) } : b;
            })
          );
          setSelectedIds((prev) =>
            prev.map((id) => {
              const item = chosen.find((b) => String(b.id) === id);
              const k = String(item?.email || "").trim().toLowerCase();
              const match = k ? insertedByEmail.get(k) : undefined;
              return match ? String(match.id) : id;
            })
          );
        }
      }
    }

    return Array.from(new Set(resolvedIds));
  };

  const openTalentZoom = async (talentId: string) => {
    const cleanId = String(talentId).trim();
    setZoomedTalentId(cleanId);
    const localMatch = talentMap.get(cleanId.toLowerCase()) || null;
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
    } finally {
      clearTimeout(timer);
      setLoadingZoomedTalent(false);
    }
  };

  const assessmentMap = useMemo(() => {
    const map = new Map<string, CreatedAssessment>();
    for (const a of createdList) map.set(String(a.id), a);
    return map;
  }, [createdList]);

  const enrichedResults = useMemo(() => {
    const q = resultSearch.trim().toLowerCase();

    return submissions
      .map((sub) => {
        const assessment = assessmentMap.get(String(sub.assessment_id));
        const subEmail = String(sub.talent_email || "").trim().toLowerCase();
        const talentIdKey = String(sub.talent_id || "").trim().toLowerCase();
        const talent =
          talentMap.get(talentIdKey) ||
          (subEmail ? talentByEmailMap.get(subEmail) : undefined);

        const resolvedName =
          getTalentDisplayName(talent, sub.talent_email, sub.full_name) ||
          String(talent?.phone || "").trim() ||
          `Apprenant #${String(sub.talent_id || sub.id).slice(0, 8)}`;

        return {
          ...sub,
          resolvedTalentId: String(talent?.id || sub.talent_id),
          assessmentTitle: assessment?.title || "Évaluation",
          assessmentTheme: assessment?.theme || "—",
          assessmentCode: assessment?.code || "—",
          talentName: resolvedName,
          talentEmail: talent?.email || sub.talent_email || "—",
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
    talentByEmailMap,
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
    const target = zoomedTalentId.trim().toLowerCase();
    return submissions
      .filter((s) => String(s.talent_id).trim().toLowerCase() === target)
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

  const filteredBeneficiaries = useMemo(() => {
    const q = searchTalent.trim().toLowerCase();
    if (!q) return sessionBeneficiaries;
    return sessionBeneficiaries.filter(
      (t) =>
        getTalentDisplayName(t).toLowerCase().includes(q) ||
        String(t.email || "").toLowerCase().includes(q) ||
        String(t.phone || "").toLowerCase().includes(q) ||
        String(t.promo || "").toLowerCase().includes(q) ||
        String(t.city || t.location || "").toLowerCase().includes(q)
    );
  }, [sessionBeneficiaries, searchTalent]);

  const toggleTalent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredBeneficiaries.map((t) => String(t.id));
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInviteFeedback(null);

    try {
      setGenerating(true);
      const allowedTalentIds = await resolveAllowedTalentIds();

      const res = await fetch("/api/assessments/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainerName: trainerName.trim(),
          theme: theme.trim(),
          title: title.trim() || `Évaluation ${theme.trim()} — ${level}`,
          level,
          questionCount,
          allowedTalentIds,
        }),
      });

      const rawText = await res.text();
      let json: {
        success?: boolean;
        assessment?: CreatedAssessment;
        error?: string;
      } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        throw new Error(
          `Réponse non-JSON (${res.status} ${res.statusText}) sur /api/assessments/generate.`
        );
      }

      if (!res.ok || !json.success || !json.assessment) {
        throw new Error(json.error || "Impossible de générer le test.");
      }

      setCreatedList((prev) => [json.assessment!, ...prev]);
      setTitle("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur de génération.");
    } finally {
      setGenerating(false);
    }
  };

  const getShareUrl = (code: string) => {
    const base =
      process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== "undefined" ? window.location.origin : "");
    return `${base.replace(/\/$/, "")}/test/${code}`;
  };

  const copyLink = async (code: string) => {
    await navigator.clipboard.writeText(getShareUrl(code));
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const sendInviteEmail = async (item: CreatedAssessment) => {
    const targets = sessionBeneficiaries
      .filter((t) => selectedIds.includes(String(t.id)))
      .filter((t) => String(t.email || "").includes("@"))
      .map((t) => ({
        full_name: getTalentDisplayName(t) || "Candidat",
        email: String(t.email).trim().toLowerCase(),
      }));

    if (targets.length === 0) {
      setInviteFeedback({
        type: "error",
        message:
          "Importez un fichier Excel et cochez au moins un bénéficiaire avec e-mail valide.",
      });
      return;
    }

    setSendingCode(item.code);
    setInviteFeedback(null);

    try {
      const res = await fetch("/api/test/send-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testTitle: item.title,
          testUrl: getShareUrl(item.code),
          recipients: targets,
        }),
      });

      const rawText = await res.text();
      let data: {
        success?: boolean;
        sent?: number;
        failed?: number;
        error?: string;
      } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          `Réponse non-JSON (${res.status} ${res.statusText}) sur /api/test/send-invite.`
        );
      }

      if (!res.ok || !data.success) {
        throw new Error(
          data.error || `Échec de l'envoi (HTTP ${res.status}).`
        );
      }

      setInviteFeedback({
        type: "success",
        message: `Invitations envoyées pour "${item.title}" : ${data.sent ?? 0} réussie(s), ${data.failed ?? 0} échec(s).`,
      });
    } catch (err: unknown) {
      setInviteFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Erreur d'envoi.",
      });
    } finally {
      setSendingCode(null);
    }
  };

  const handleExportExcel = () => {
    const rowsToExport = enrichedResults.map((r) => ({
      Beneficiaire: r.talentName,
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
    <div className="min-h-screen bg-[#F5F5F5] text-black">
      <OdcNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white p-6 border border-gray-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 bg-[#FF7900] text-black text-xs font-bold">
              Espace Formateur — Évaluations &amp; Résultats
            </span>
            <h1 className="text-2xl font-bold text-black mt-2">
              Générateur automatique de tests &amp; Résultats
            </h1>
            <p className="text-xs text-gray-600 mt-1">
              Générez un lien unique par test, consultez chaque participant et
              zoomez sur son profil complet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleDirectExcelFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => excelInputRef.current?.click()}
              className="px-4 py-2.5 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none transition cursor-pointer"
            >
              + Importer bénéficiaires
            </button>
            <a
              href="#resultats-apprenants"
              className="px-4 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] text-black text-xs font-bold rounded-none transition"
            >
              Tests &amp; Résultats ({submissions.length}) →
            </a>
          </div>
        </div>

        <form
          onSubmit={handleGenerate}
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          <div className="bg-white p-6 border border-gray-300 space-y-4">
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
                className="w-full px-3.5 py-2.5 border border-gray-300 bg-white text-xs font-bold text-black rounded-none"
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
                className="w-full px-3.5 py-2.5 border border-gray-300 bg-white text-xs text-black rounded-none"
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
                  className="w-full px-3.5 py-2.5 border border-gray-300 bg-white text-xs font-bold text-black rounded-none"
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
                className="w-full px-3.5 py-2.5 border border-gray-300 bg-white text-xs text-black rounded-none"
              />
            </div>

            {error && (
              <div className="p-3 bg-gray-100 border border-black text-xs font-bold text-black rounded-none">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full py-3.5 px-5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-black text-xs font-bold rounded-none transition cursor-pointer"
            >
              {generating
                ? "Génération automatique par IA..."
                : "Générer un nouveau test avec lien unique →"}
            </button>
          </div>

          <div className="bg-white p-6 border border-gray-300 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-black">
                2. Bénéficiaires de la session ({selectedIds.length} sélectionnés)
              </h2>
              <div className="flex items-center gap-3 text-xs font-bold">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="text-black underline hover:text-[#FF7900] cursor-pointer"
                >
                  Tout cocher
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="text-gray-600 underline cursor-pointer"
                  >
                    Réinitialiser
                  </button>
                )}
              </div>
            </div>

            <input
              type="text"
              value={searchTalent}
              onChange={(e) => setSearchTalent(e.target.value)}
              placeholder="Filtrer par nom, email, téléphone, lieu ou promotion..."
              className="w-full px-3.5 py-2 border border-gray-300 bg-white text-xs text-black rounded-none"
            />

            <div className="max-h-72 overflow-y-auto divide-y divide-gray-200 border border-gray-300 bg-gray-50/40">
              {filteredBeneficiaries.length === 0 ? (
                <p className="p-6 text-center text-xs text-gray-500">
                  Aucun bénéficiaire chargé. Cliquez sur + Importer bénéficiaires.
                </p>
              ) : (
                filteredBeneficiaries.map((t) => {
                  const tid = String(t.id);
                  const checked = selectedIds.includes(tid);
                  return (
                    <label
                      key={tid}
                      className="flex items-center justify-between gap-3 p-2.5 bg-white hover:bg-gray-100 cursor-pointer text-xs"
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
                            {getTalentDisplayName(t) ||
                              t.email ||
                              t.phone ||
                              "Bénéficiaire"}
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
                })
              )}
            </div>
          </div>
        </form>

        <div className="bg-white p-6 border border-gray-300 space-y-4">
          <h2 className="text-base font-bold text-black">
            Liens uniques générés à partager
          </h2>

          {inviteFeedback && (
            <div
              className={`p-3 border text-xs font-bold ${
                inviteFeedback.type === "success"
                  ? "bg-gray-100 border-black text-black"
                  : "bg-gray-100 border-[#FF7900] text-black"
              }`}
            >
              {inviteFeedback.message}
            </div>
          )}

          {createdList.length === 0 ? (
            <p className="text-xs text-gray-600">
              Aucun test généré pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-gray-200 border-t border-gray-200">
              {createdList.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div>
                    <span className="px-2 py-0.5 bg-[#FF7900] text-black text-[11px] font-bold mr-2">
                      {item.theme}
                    </span>
                    <span className="text-xs font-bold text-black">
                      {item.title}
                    </span>
                    <p className="text-xs font-mono text-gray-700 mt-1 break-all">
                      {getShareUrl(item.code)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={sendingCode === item.code}
                      onClick={() => sendInviteEmail(item)}
                      className="px-3.5 py-2 border border-black bg-white hover:bg-gray-100 disabled:opacity-50 text-black text-xs font-bold rounded-none transition cursor-pointer"
                    >
                      {sendingCode === item.code
                        ? "Envoi..."
                        : `Envoyer par e-mail (${selectedIds.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAssessmentFilter(String(item.id));
                        document
                          .getElementById("resultats-apprenants")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="px-3.5 py-2 bg-[#FF7900] hover:bg-[#e56d00] text-black text-xs font-bold rounded-none transition cursor-pointer"
                    >
                      Résultats du test
                    </button>
                    <button
                      type="button"
                      onClick={() => copyLink(item.code)}
                      className="px-3.5 py-2 border border-gray-300 bg-gray-50 hover:bg-gray-100 text-black text-xs font-bold rounded-none transition cursor-pointer"
                    >
                      {copiedCode === item.code
                        ? "Lien copié !"
                        : "Copier le lien"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          id="resultats-apprenants"
          className="bg-white p-6 border border-gray-300 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-black">
                Bénéficiaires ayant passé le test &amp; Résultats
              </h2>
              <p className="text-xs text-gray-600 mt-0.5">
                {enrichedResults.length} soumission(s) · Score moyen :{" "}
                <span className="font-bold text-black">
                  {averageScore} / 100
                </span>{" "}
                · Cliquez sur un nom pour zoomer sur son profil complet.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadResults}
                disabled={loadingResults}
                className="px-3.5 py-2 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none transition cursor-pointer"
              >
                {loadingResults ? "Actualisation..." : "Actualiser"}
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={enrichedResults.length === 0}
                className="px-4 py-2 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-40 text-black text-xs font-bold rounded-none transition cursor-pointer"
              >
                Exporter Excel
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-gray-600 mr-1">
              Critères :
            </span>
            <span className="px-2 py-0.5 bg-[#FF7900] text-black text-[11px] font-bold">
              {level}
            </span>
            <span className="px-2 py-0.5 bg-gray-100 border border-gray-300 text-black text-[11px] font-bold">
              {questionCount} questions
            </span>
            <span className="px-2 py-0.5 bg-gray-100 border border-gray-300 text-black text-[11px] font-bold">
              {enrichedResults.length} résultats
            </span>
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
                className="w-full px-3.5 py-2 border border-gray-300 bg-white text-xs text-black rounded-none"
              />
            </div>
          </div>

          {enrichedResults.length === 0 ? (
            <p className="text-xs text-gray-600 py-4">
              Aucune soumission trouvée pour ce filtre.
            </p>
          ) : (
            <div className="overflow-x-auto border border-gray-300">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-gray-100 border-b border-gray-300 text-black font-bold">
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
                <tbody className="divide-y divide-gray-200 bg-white">
                  {enrichedResults.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => openTalentZoom(r.resolvedTalentId)}
                          className="font-bold text-black underline hover:text-[#FF7900] text-left cursor-pointer"
                        >
                          {r.talentName}
                        </button>
                        <p className="text-[11px] text-gray-600">
                          {[
                            r.talentPromo,
                            r.talentCity !== "—" ? r.talentCity : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </td>
                      <td className="p-3 text-gray-800">
                        <p>{r.talentEmail}</p>
                        <p className="text-[11px] text-gray-600">
                          {r.talentPhone}
                        </p>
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
                        <span className="px-2.5 py-1 bg-gray-100 border border-gray-300 text-black text-[11px] font-bold">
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
                          onClick={() => openTalentZoom(r.resolvedTalentId)}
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
                  {getTalentDisplayName(fetchedTalentDetail) ||
                    fetchedTalentDetail?.email ||
                    fetchedTalentDetail?.phone ||
                    `Bénéficiaire #${zoomedTalentId}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setZoomedTalentId(null)}
                className="px-3 py-1.5 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none cursor-pointer"
              >
                Fermer ✕
              </button>
            </div>

            {loadingZoomedTalent && !fetchedTalentDetail ? (
              <p className="text-xs text-gray-600 font-semibold">
                Chargement du profil complet...
              </p>
            ) : !fetchedTalentDetail ? (
              <p className="text-xs text-gray-600">Profil introuvable.</p>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(fetchedTalentDetail).map(([k, v]) => (
                  <div
                    key={k}
                    className="p-2.5 border border-gray-200 bg-gray-50/50"
                  >
                    <dt className="font-bold text-gray-500">
                      {formatFieldLabel(k)}
                    </dt>
                    <dd className="text-black mt-0.5 break-all">
                      {formatFieldValue(k, v)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Historique des tests ({zoomedTalentSubmissions.length})
              </h4>
              {zoomedTalentSubmissions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 border border-gray-200 bg-gray-50 flex items-center justify-between text-xs"
                >
                  <span className="font-bold">
                    {s.assessmentTitle} ({s.assessmentTheme})
                  </span>
                  <span className="font-bold">
                    {s.score}/100 · {s.level}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}