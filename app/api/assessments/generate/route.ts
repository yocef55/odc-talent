import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export interface GeneratedQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
}

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

function generateUniqueCode(theme: string): string {
  const prefix =
    theme
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 6) || "test";

  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let token = "";
  for (let i = 0; i < 6; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${token}`;
}

function fallbackQuestions(theme: string, count: number): GeneratedQuestion[] {
  const bank: GeneratedQuestion[] = [
    {
      id: 1,
      question: `Quelle est la bonne pratique fondamentale en ${theme} pour maintenir un code lisible et évolutif ?`,
      options: [
        "Découper en modules courts et nommer clairement les responsabilités",
        "Tout écrire dans un seul fichier sans structure",
        "Désactiver la gestion des erreurs",
        "Dupliquer le code à chaque besoin",
      ],
      correctIndex: 0,
    },
    {
      id: 2,
      question: `Lorsqu'une anomalie survient dans un projet ${theme}, quelle étape prioriser en premier ?`,
      options: [
        "Supprimer la base de données",
        "Reproduire l'erreur et analyser les logs / messages d'erreur",
        "Modifier au hasard plusieurs fichiers",
        "Ignorer l'avertissement",
      ],
      correctIndex: 1,
    },
    {
      id: 3,
      question: `Quel rôle joue la revue de code ou la validation qualité dans une équipe ${theme} ?`,
      options: [
        "Ralentir la livraison sans bénéfice",
        "Détecter les bugs tôt et harmoniser les conventions",
        "Remplacer les tests unitaires",
        "Supprimer la documentation",
      ],
      correctIndex: 1,
    },
    {
      id: 4,
      question: `Quelle approche favorise la performance et la maintenabilité sur un livrable ${theme} ?`,
      options: [
        "Mesurer avant d'optimiser et éviter les opérations inutiles",
        "Charger toutes les données en mémoire sans filtre",
        "Codifier des secrets en clair dans le code",
        "Omettre la validation des entrées utilisateur",
      ],
      correctIndex: 0,
    },
    {
      id: 5,
      question: `Comment préparer efficacement un projet ${theme} avant sa mise en production ?`,
      options: [
        "Tester les cas limites, vérifier les variables d'environnement et documenter",
        "Tester uniquement le cas nominal",
        "Laisser des points d'arrêt ou données de test",
        "Déployer sans sauvegarde",
      ],
      correctIndex: 0,
    },
  ];

  return Array.from({ length: count }, (_, idx) => {
    const item = bank[idx % bank.length];
    return { ...item, id: idx + 1 };
  });
}

async function generateWithAI(
  theme: string,
  level: string,
  count: number
): Promise<GeneratedQuestion[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return fallbackQuestions(theme, count);
  }

  const prompt = `Génère exactement ${count} questions QCM techniques et pratiques sur la thématique "${theme}" (niveau cible : ${level}) en français.
Réponds UNIQUEMENT avec un tableau JSON valide, sans markdown ni texte autour, au format :
[{"id":1,"question":"...","options":["A","B","C","D"],"correctIndex":0}]
Chaque question doit avoir exactement 4 options et un correctIndex entre 0 et 3.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!res.ok) {
      return fallbackQuestions(theme, count);
    }

    const json = await res.json();
    const rawText: string =
      json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleaned = rawText
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return fallbackQuestions(theme, count);
    }

    return parsed.slice(0, count).map((q, i) => ({
      id: i + 1,
      question: String(q.question || ""),
      options:
        Array.isArray(q.options) && q.options.length === 4
          ? q.options.map(String)
          : ["Option A", "Option B", "Option C", "Option D"],
      correctIndex:
        typeof q.correctIndex === "number" &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3
          ? q.correctIndex
          : 0,
    }));
  } catch {
    return fallbackQuestions(theme, count);
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: "Configuration Supabase manquante." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const theme = String(body.theme || "").trim();
    const title =
      String(body.title || "").trim() || `Évaluation ${theme || "ODC"}`;
    const level = String(body.level || "Intermédiaire").trim();
    const trainerName = String(body.trainerName || "").trim() || null;
    const promo = String(body.promo || "").trim() || null;
    const questionCount = Math.max(
      3,
      Math.min(15, Math.round(Number(body.questionCount || 5)))
    );
    const allowedTalentIds: string[] = Array.isArray(body.allowedTalentIds)
      ? body.allowedTalentIds.map(String).filter(Boolean)
      : [];

    if (!theme) {
      return NextResponse.json(
        { success: false, error: "La thématique du test est obligatoire." },
        { status: 400 }
      );
    }

    const category =
      theme.toLowerCase().includes("design") ||
      theme.toLowerCase().includes("ux") ||
      theme.toLowerCase().includes("ui")
        ? "design"
        : "tech";

    const questions = await generateWithAI(theme, level, questionCount);

    let inserted = null;
    let lastError = "";

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateUniqueCode(theme);
      const { data, error } = await supabase
        .from("assessments")
        .insert({
          code,
          title,
          theme,
          category,
          trainer_name: trainerName,
          promo,
          questions,
          allowed_talent_ids: allowedTalentIds,
          is_active: true,
        })
        .select("*")
        .single();

      if (!error && data) {
        inserted = data;
        break;
      }
      lastError = error?.message || "Erreur d'insertion.";
    }

    if (!inserted) {
      return NextResponse.json(
        { success: false, error: lastError || "Impossible de générer un lien unique." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      assessment: inserted,
      sharePath: `/test/${inserted.code}`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Erreur serveur.",
      },
      { status: 500 }
    );
  }
}