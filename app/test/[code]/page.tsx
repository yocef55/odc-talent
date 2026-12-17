"use client";

import React, { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import OdcNavbar from "@/components/OdcNavbar";

interface QuestionItem {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
}

interface AssessmentData {
  id: string;
  code: string;
  title: string;
  theme: string;
  category: string;
  questions: QuestionItem[];
  allowed_talent_ids?: string[] | null;
}

interface VerifiedTalent {
  id: string;
  full_name: string;
  promo?: string | null;
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
);

function getLevel(score: number): string {
  if (score >= 85) return "Expert";
  if (score >= 65) return "Avancé";
  if (score >= 40) return "Intermédiaire";
  return "Débutant";
}

function AssessmentByCodeContent() {
  const pathname = usePathname();
  const segments = String(pathname || "")
    .split("/")
    .filter(Boolean);
  const rawCode =
    segments.length >= 2 && segments[0] === "test" ? segments[1] : "";
  const code = decodeURIComponent(rawCode).trim().toLowerCase();

  const [assessment, setAssessment] = useState<AssessmentData | null>(null);
  const [loadingTest, setLoadingTest] = useState(false);
  const [testError, setTestError] = useState("");

  const [identifier, setIdentifier] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState("");
  const [talent, setTalent] = useState<VerifiedTalent | null>(null);

  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<{
    score: number;
    level: string;
    correctCount: number;
    total: number;
    passed: boolean;
    qualifiedRole: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchAssessment() {
      if (!code) {
        if (active) {
          setLoadingTest(false);
          setTestError("Code de test manquant dans l'URL.");
        }
        return;
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
      const supabaseKey =
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        "";

      if (!supabaseUrl || !supabaseKey) {
        if (active) {
          setLoadingTest(false);
          setTestError("Configuration Supabase manquante dans .env.local.");
        }
        return;
      }

      setLoadingTest(true);
      setTestError("");

      const timer = setTimeout(() => {
        if (active) {
          setLoadingTest(false);
          setTestError(
            "Le chargement a dépassé le délai attendu. Vérifiez la table assessments et les règles RLS dans Supabase."
          );
        }
      }, 8000);

      try {
        const { data, error } = await supabase
          .from("assessments")
          .select("*")
          .eq("code", code)
          .eq("is_active", true)
          .maybeSingle();

        clearTimeout(timer);
        if (!active) return;

        if (error) {
          setAssessment(null);
          setTestError(`Erreur Supabase : ${error.message}`);
        } else if (!data) {
          setAssessment(null);
          setTestError(`Aucun test actif trouvé pour le code "${code}".`);
        } else {
          setAssessment(data as AssessmentData);
        }
      } catch (err: unknown) {
        clearTimeout(timer);
        if (!active) return;
        setAssessment(null);
        setTestError(
          err instanceof Error ? err.message : "Erreur de connexion."
        );
      } finally {
        if (active) setLoadingTest(false);
      }
    }

    fetchAssessment();

    return () => {
      active = false;
    };
  }, [code]);

  const handleIdentify = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    if (!identifier.trim()) {
      setAuthError("Veuillez saisir votre e-mail ou numéro de téléphone.");
      return;
    }

    try {
      setVerifying(true);
      const res = await fetch(
        `/api/talent/test?identifier=${encodeURIComponent(identifier.trim())}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok || !json.success || !json.talent) {
        throw new Error(json.error || "Bénéficiaire introuvable.");
      }

      const allowed = assessment?.allowed_talent_ids || [];
      if (allowed.length > 0 && !allowed.includes(String(json.talent.id))) {
        throw new Error(
          "Votre profil n'est pas inscrit sur cette session de test."
        );
      }

      setTalent(json.talent);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : "Erreur de vérification."
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    if (!assessment || !talent) return;

    const qs = assessment.questions || [];
    if (Object.keys(answers).length < qs.length) {
      setSubmitError("Veuillez répondre à toutes les questions.");
      return;
    }

    let correctCount = 0;
    for (const q of qs) {
      if (answers[q.id] === q.correctIndex) correctCount++;
    }
    const score = Math.round((correctCount / qs.length) * 100);
    const level = getLevel(score);

    try {
      setSubmitting(true);

      const res = await fetch("/api/talent/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          talentId: talent.id,
          assessmentId: assessment.id,
          testTheme: assessment.theme,
          testTitle: assessment.title,
          score,
          level,
          correctCount,
          totalQuestions: qs.length,
          passThreshold: 65,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erreur d'enregistrement.");
      }

      setResult({
        score,
        level: json.level || level,
        correctCount,
        total: qs.length,
        passed: Boolean(json.passed),
        qualifiedRole: json.qualifiedRole || null,
      });
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Erreur lors de la soumission."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForNextLearner = () => {
    setTalent(null);
    setResult(null);
    setAnswers({});
    setIdentifier("");
    setAuthError("");
    setSubmitError("");
  };

  return (
    <div className="min-h-screen bg-gray-50 text-black">
      <OdcNavbar />

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {loadingTest ? (
          <div className="bg-white p-8 border border-gray-200 text-center text-xs font-bold text-gray-600">
            Chargement du test...
          </div>
        ) : testError || !assessment ? (
          <div className="bg-white p-8 border border-red-300 text-center text-xs font-bold text-red-800">
            {testError || "Test introuvable."}
          </div>
        ) : result ? (
          <div className="bg-white p-8 border-2 border-[#FF7900] text-center space-y-5">
            <p className="text-xs font-bold uppercase text-gray-600">
              {assessment.title} — {talent?.full_name}
            </p>
            <div className="text-5xl font-black text-[#FF7900]">
              {result.score} <span className="text-xl text-black">/ 100</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-block px-4 py-1.5 bg-black text-white text-sm font-bold">
                Niveau : {result.level}
              </span>
              {result.passed && result.qualifiedRole && (
                <span className="inline-block px-4 py-1.5 bg-[#FF7900] text-black text-sm font-bold">
                  Profil qualifié : {result.qualifiedRole}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-700">
              {result.correctCount} bonne(s) réponse(s) sur {result.total}. Votre résultat a été enregistré.
            </p>
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={resetForNextLearner}
                className="px-6 py-3 bg-[#FF7900] hover:bg-[#e56d00] text-black text-xs font-bold rounded-none transition"
              >
                Terminer
              </button>
            </div>
          </div>
        ) : !talent ? (
          <form
            onSubmit={handleIdentify}
            className="bg-white p-6 border border-gray-200 space-y-4"
          >
            <span className="px-2.5 py-1 bg-[#FF7900] text-black text-xs font-bold">
              {assessment.theme}
            </span>
            <h1 className="text-2xl font-bold text-black">
              {assessment.title}
            </h1>
            <p className="text-xs text-gray-600">
              Connectez-vous avec votre e-mail ou numéro de téléphone enregistré.
            </p>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="ex: nom.prenom@domaine.com ou 06XXXXXXXX"
              className="w-full px-4 py-3 border border-gray-300 text-sm text-black rounded-none"
            />
            {authError && (
              <div className="p-3 bg-red-50 border border-red-300 text-xs font-bold text-red-800 rounded-none">
                {authError}
              </div>
            )}
            <button
              type="submit"
              disabled={verifying}
              className="w-full py-3.5 px-5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-black text-sm font-bold rounded-none transition"
            >
              {verifying ? "Vérification..." : "Démarrer le test →"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-orange-50 border border-[#FF7900] p-4">
              <p className="text-xs font-bold text-black">
                {assessment.theme} — {assessment.title}
              </p>
              <p className="text-sm font-bold text-black mt-0.5">
                Bénéficiaire : {talent.full_name}
              </p>
            </div>

            {(assessment.questions || []).map((q, idx) => (
              <div
                key={q.id}
                className="bg-white p-6 border border-gray-200 space-y-3"
              >
                <h2 className="text-sm font-bold text-black">
                  Question {idx + 1} : {q.question}
                </h2>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const checked = answers[q.id] === optIdx;
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-3 p-3 border cursor-pointer text-xs font-semibold ${
                          checked
                            ? "border-[#FF7900] bg-orange-50 text-black font-bold"
                            : "border-gray-200 text-gray-800"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={checked}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className="accent-[#FF7900]"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}

            {submitError && (
              <div className="p-4 bg-red-50 border border-red-300 text-xs font-bold text-red-800 rounded-none">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-black text-sm font-bold rounded-none transition"
            >
              {submitting
                ? "Enregistrement de votre score..."
                : "Valider et voir mon résultat"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export default function AssessmentByCodePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center text-xs font-bold text-gray-600">
          Chargement du test...
        </div>
      }
    >
      <AssessmentByCodeContent />
    </Suspense>
  );
}