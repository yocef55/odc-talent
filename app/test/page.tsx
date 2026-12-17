"use client";

import React, { Suspense, useState } from "react";
import OdcNavbar from "@/components/OdcNavbar";

interface VerifiedTalent {
  id: string;
  full_name: string;
  promo?: string;
}

interface QuestionItem {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
}

const QUESTIONS: QuestionItem[] = [
  {
    id: 1,
    question: "Quel protocole est utilisé pour sécuriser les échanges web (HTTPS) ?",
    options: ["FTP", "TLS / SSL", "SMTP", "Telnet"],
    correctIndex: 1,
  },
  {
    id: 2,
    question: "Dans Git, quelle commande permet de créer et basculer sur une nouvelle branche ?",
    options: ["git branch -d", "git checkout -b", "git merge", "git pull origin"],
    correctIndex: 1,
  },
  {
    id: 3,
    question: "Quel code HTTP indique qu'une ressource a été créée avec succès ?",
    options: ["200 OK", "201 Created", "204 No Content", "401 Unauthorized"],
    correctIndex: 1,
  },
  {
    id: 4,
    question: "En SQL, quelle clause permet de filtrer les résultats après un GROUP BY ?",
    options: ["WHERE", "ORDER BY", "HAVING", "DISTINCT"],
    correctIndex: 2,
  },
  {
    id: 5,
    question: "Quel hook React permet d'exécuter un effet après le rendu d'un composant ?",
    options: ["useState", "useMemo", "useEffect", "useRef"],
    correctIndex: 2,
  },
];

function TestContent() {
  const [identifier, setIdentifier] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState("");
  const [talent, setTalent] = useState<VerifiedTalent | null>(null);

  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<{
    fullName: string;
    score: number;
    level: string;
    correctCount: number;
  } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    if (!identifier.trim()) {
      setAuthError("Veuillez saisir votre adresse email ou votre numéro de téléphone.");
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
        throw new Error(json.error || "Identifiant introuvable.");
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

  const handleSelectOption = (questionId: number, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleSubmitTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");

    if (!talent) {
      setSubmitError("Session expirée : veuillez saisir votre email ou téléphone.");
      return;
    }

    if (Object.keys(answers).length < QUESTIONS.length) {
      setSubmitError("Veuillez répondre à toutes les questions avant de valider.");
      return;
    }

    let correctCount = 0;
    for (const q of QUESTIONS) {
      if (answers[q.id] === q.correctIndex) {
        correctCount++;
      }
    }

    const score = Math.round((correctCount / QUESTIONS.length) * 100);

    try {
      setSubmitting(true);
      const res = await fetch("/api/talent/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          talentId: talent.id,
          identifier: identifier.trim(),
          score,
          category: "tech",
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erreur lors de l'enregistrement du score.");
      }

      setResult({
        fullName: json.fullName || talent.full_name,
        score: json.score,
        level: json.level,
        correctCount,
      });
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Erreur lors de la soumission."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetSession = () => {
    setTalent(null);
    setResult(null);
    setAnswers({});
    setIdentifier("");
    setAuthError("");
    setSubmitError("");
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <OdcNavbar />

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs">
          <span className="px-2.5 py-1 rounded bg-orange-50 text-[#FF7900] text-xs font-extrabold">
            Espace Apprenant ODC
          </span>
          <h1 className="text-2xl font-extrabold text-gray-900 mt-2">
            Test d&apos;évaluation en ligne
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Saisissez votre email ou votre numéro de téléphone enregistré pour démarrer votre test.
          </p>
        </div>

        {result ? (
          <div className="bg-white p-8 rounded-2xl border-2 border-[#FF7900] text-center space-y-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Résultat de {result.fullName}
            </p>

            <div className="text-5xl font-black text-[#FF7900]">
              {result.score} <span className="text-xl text-gray-400">/ 100</span>
            </div>

            <div>
              <span className="inline-block px-4 py-1.5 rounded-full bg-gray-900 text-white text-sm font-extrabold">
                Niveau : {result.level}
              </span>
            </div>

            <p className="text-xs text-gray-600">
              {result.correctCount} bonne(s) réponse(s) sur {QUESTIONS.length}. Votre résultat a bien été enregistré.
            </p>

            <div className="pt-3 flex justify-center">
              <button
                type="button"
                onClick={resetSession}
                className="px-5 py-2.5 rounded-lg border border-gray-300 text-xs font-bold text-gray-800 hover:border-gray-900 transition"
              >
                Terminer / Passer pour un autre apprenant
              </button>
            </div>
          </div>
        ) : !talent ? (
          <form
            onSubmit={handleLogin}
            className="bg-white p-6 rounded-2xl border border-gray-200 space-y-4 shadow-xs"
          >
            <label className="block text-sm font-extrabold text-gray-900">
              Email ou numéro de téléphone
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="ex: nom.prenom@domaine.com ou 06XXXXXXXX / +2126XXXXXXXX"
              className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 focus:outline-none focus:border-[#FF7900]"
            />

            {authError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="w-full py-3 rounded-xl bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-white text-sm font-extrabold transition"
            >
              {verifying ? "Vérification de votre profil..." : "Accéder au test →"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitTest} className="space-y-6">
            <div className="bg-orange-50/70 border border-orange-200 p-4 rounded-2xl flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#FF7900]">Apprenant identifié</p>
                <p className="text-base font-extrabold text-gray-900">
                  {talent.full_name}{" "}
                  <span className="text-xs font-semibold text-gray-600">
                    ({talent.promo || "Promotion 2026"})
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={resetSession}
                className="text-xs font-bold text-gray-700 underline hover:text-gray-900"
              >
                Changer d&apos;identifiant
              </button>
            </div>

            {QUESTIONS.map((q, idx) => (
              <div
                key={q.id}
                className="bg-white p-6 rounded-2xl border border-gray-200 space-y-3"
              >
                <h2 className="text-sm font-extrabold text-gray-900">
                  Question {idx + 1} : {q.question}
                </h2>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const checked = answers[q.id] === optIdx;
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-xs font-semibold transition ${
                          checked
                            ? "border-[#FF7900] bg-orange-50/60 text-gray-900"
                            : "border-gray-200 hover:border-gray-400 text-gray-700"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={checked}
                          onChange={() => handleSelectOption(q.id, optIdx)}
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
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-white text-sm font-extrabold transition"
            >
              {submitting
                ? "Calcul et enregistrement du score..."
                : "Terminer le test et voir mon score"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export default function TestPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <p className="text-sm text-gray-600">Chargement du test...</p>
        </div>
      }
    >
      <TestContent />
    </Suspense>
  );
}