export type TalentLevel = "Junior" | "Intermédiaire" | "Senior" | "Lead";

export interface TalentProfileInput {
  fullName?: string | null;
  bio?: string | null;
  skills?: string[] | string | null;
  experienceYears?: number | null;
  score?: number | null;
  testTheme?: string | null;
  testTitle?: string | null;
  pitchSummary?: string | null;
}

export interface PassedTestInput extends TalentProfileInput {
  passed?: boolean;
  totalQuestions?: number | null;
  maxScore?: number | null;
  percentage?: number | null;
}

export interface TalentClassificationResult {
  qualifiedRole: string;
  level: TalentLevel;
  skills: string[];
  matchScore: number; // 0 à 100
  summary: string;
  source: "gemini" | "rule-based";
}

const ROLE_RULES: Array<{
  role: string;
  keywords: string[];
  defaultSkills: string[];
}> = [
  {
    role: "Développeur Full-Stack / Web",
    keywords: [
      "react",
      "next.js",
      "nextjs",
      "node",
      "node.js",
      "typescript",
      "javascript",
      "html",
      "css",
      "tailwind",
      "full-stack",
      "fullstack",
      "frontend",
      "backend",
      "api",
      "sql",
      "supabase",
      "mysql",
      "postgres",
      "php",
      "laravel",
      "wordpress",
    ],
    defaultSkills: ["JavaScript", "TypeScript", "React", "Node.js", "SQL"],
  },
  {
    role: "Data / IA & Machine Learning",
    keywords: [
      "python",
      "data",
      "pandas",
      "numpy",
      "scikit-learn",
      "machine learning",
      "ia",
      "ai",
      "llm",
      "gemini",
      "prompt",
      "analytics",
      "bi",
      "sql",
      "deep learning",
      "forecast",
      "matplotlib",
    ],
    defaultSkills: ["Python", "Data Analysis", "Machine Learning", "SQL"],
  },
  {
    role: "UI / UX & Design Produit",
    keywords: [
      "figma",
      "ui",
      "ux",
      "design",
      "wireframe",
      "prototype",
      "maquette",
      "graphisme",
      "branding",
      "design system",
    ],
    defaultSkills: ["UI/UX", "Figma", "Prototyping", "Design System"],
  },
  {
    role: "Marketing Digital, Growth & SEO",
    keywords: [
      "seo",
      "sea",
      "ads",
      "meta ads",
      "google ads",
      "marketing",
      "growth",
      "acquisition",
      "copywriting",
      "analytics",
      "conversion",
      "media buying",
      "community",
    ],
    defaultSkills: ["SEO", "Performance Marketing", "Analytics", "Acquisition"],
  },
  {
    role: "DevOps, Cloud & Cybersécurité",
    keywords: [
      "docker",
      "kubernetes",
      "aws",
      "azure",
      "gcp",
      "cloud",
      "devops",
      "ci/cd",
      "linux",
      "bash",
      "sécurité",
      "security",
      "cyber",
      "git",
      "cloudflare",
    ],
    defaultSkills: ["Linux", "Docker", "Cloud", "CI/CD", "Git"],
  },
  {
    role: "Gestion de Projet / Product",
    keywords: [
      "product",
      "agile",
      "scrum",
      "kanban",
      "chef de projet",
      "project manager",
      "coordination",
      "roadmap",
      "backlog",
      "management",
    ],
    defaultSkills: ["Agile / Scrum", "Product Management", "Roadmap"],
  },
];

function normalizeSkillsList(skills?: string[] | string | null): string[] {
  if (!skills) return [];
  const rawList = Array.isArray(skills) ? skills : skills.split(/[,;|/]+/);
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of rawList) {
    const trimmed = String(item).trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }

  return cleaned;
}

function inferLevel(
  experienceYears?: number | null,
  score?: number | null,
  textLower = ""
): TalentLevel {
  if (typeof experienceYears === "number") {
    if (experienceYears >= 7) return "Lead";
    if (experienceYears >= 4) return "Senior";
    if (experienceYears >= 2) return "Intermédiaire";
    return "Junior";
  }

  if (/\b(lead|principal|architect|directeur)\b/.test(textLower)) return "Lead";
  if (/\b(senior|confirmé|experimenté|expérimenté|4\s*ans|5\s*ans|6\s*ans)\b/.test(textLower)) {
    return "Senior";
  }
  if (/\b(intermédiaire|intermediaire|2\s*ans|3\s*ans)\b/.test(textLower)) {
    return "Intermédiaire";
  }

  if (typeof score === "number") {
    if (score >= 85) return "Senior";
    if (score >= 60) return "Intermédiaire";
    return "Junior";
  }

  return "Junior";
}

function resolveScore(
  input: PassedTestInput | number,
  maxOrTotal?: number
): number | null {
  if (typeof input === "number") {
    if (typeof maxOrTotal === "number" && maxOrTotal > 0) {
      return Math.max(0, Math.min(100, Math.round((input / maxOrTotal) * 100)));
    }
    return Math.max(0, Math.min(100, Math.round(input)));
  }

  if (typeof input.percentage === "number" && !Number.isNaN(input.percentage)) {
    return Math.max(0, Math.min(100, Math.round(input.percentage)));
  }

  if (typeof input.score === "number" && !Number.isNaN(input.score)) {
    const denom =
      typeof input.maxScore === "number" && input.maxScore > 0
        ? input.maxScore
        : typeof input.totalQuestions === "number" && input.totalQuestions > 0
          ? input.totalQuestions
          : null;

    if (denom) {
      return Math.max(0, Math.min(100, Math.round((input.score / denom) * 100)));
    }
    return Math.max(0, Math.min(100, Math.round(input.score)));
  }

  return null;
}

function classifyWithRules(input: TalentProfileInput): TalentClassificationResult {
  const providedSkills = normalizeSkillsList(input.skills);
  const combinedText = [
    input.fullName,
    input.bio,
    providedSkills.join(" "),
    input.testTheme,
    input.testTitle,
    input.pitchSummary,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  let bestRole = "Talent Polyvalent Numérique";
  let bestMatches = 0;
  let bestDefaultSkills: string[] = ["Résolution de problèmes", "Travail en équipe", "Communication"];

  for (const rule of ROLE_RULES) {
    let matches = 0;
    for (const kw of rule.keywords) {
      if (combinedText.includes(kw)) {
        matches += 1;
      }
    }
    if (matches > bestMatches) {
      bestMatches = matches;
      bestRole = rule.role;
      bestDefaultSkills = rule.defaultSkills;
    }
  }

  const detectedKeywords: string[] = [];
  for (const rule of ROLE_RULES) {
    for (const kw of rule.keywords) {
      if (combinedText.includes(kw) && !detectedKeywords.some((d) => d.toLowerCase() === kw)) {
        detectedKeywords.push(kw.length <= 3 ? kw.toUpperCase() : kw);
      }
    }
  }

  const finalSkills =
    providedSkills.length > 0
      ? providedSkills
      : detectedKeywords.length > 0
        ? detectedKeywords.slice(0, 6)
        : bestDefaultSkills;

  const level = inferLevel(input.experienceYears, input.score, combinedText);

  const rawScore =
    typeof input.score === "number"
      ? Math.max(0, Math.min(100, Math.round(input.score)))
      : Math.min(95, 50 + bestMatches * 8 + finalSkills.length * 3);

  const summary = `Profil orienté ${bestRole} (niveau ${level}) avec compétences clés : ${finalSkills
    .slice(0, 5)
    .join(", ")}.`;

  return {
    qualifiedRole: bestRole,
    level,
    skills: finalSkills.slice(0, 8),
    matchScore: rawScore,
    summary,
    source: "rule-based",
  };
}

export async function classifyTalent(
  input: TalentProfileInput
): Promise<TalentClassificationResult> {
  const fallback = classifyWithRules(input);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return fallback;
  }

  try {
    const prompt = `Tu es un système de qualification de talents pour Orange Digital Center.
Analyse le profil suivant et retourne UNIQUEMENT un objet JSON valide (sans markdown) avec ces clés exactes :
{
  "qualifiedRole": "intitulé de poste clair en français",
  "level": "Junior" | "Intermédiaire" | "Senior" | "Lead",
  "skills": ["compétence 1", "compétence 2"],
  "matchScore": nombre entre 0 et 100,
  "summary": "résumé court en 1 ou 2 phrases en français"
}

Données du profil :
${JSON.stringify(input, null, 2)}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!response.ok) {
      return fallback;
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText || typeof rawText !== "string") {
      return fallback;
    }

    const parsed = JSON.parse(rawText);
    const parsedSkills = normalizeSkillsList(parsed.skills);
    const validLevels: TalentLevel[] = ["Junior", "Intermédiaire", "Senior", "Lead"];
    const level: TalentLevel = validLevels.includes(parsed.level)
      ? parsed.level
      : fallback.level;

    return {
      qualifiedRole:
        typeof parsed.qualifiedRole === "string" && parsed.qualifiedRole.trim()
          ? parsed.qualifiedRole.trim()
          : fallback.qualifiedRole,
      level,
      skills: parsedSkills.length > 0 ? parsedSkills.slice(0, 8) : fallback.skills,
      matchScore:
        typeof parsed.matchScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.matchScore)))
          : fallback.matchScore,
      summary:
        typeof parsed.summary === "string" && parsed.summary.trim()
          ? parsed.summary.trim()
          : fallback.summary,
      source: "gemini",
    };
  } catch {
    return fallback;
  }
}

export async function classifyOnPassedTest(
  input: PassedTestInput | number,
  maxOrTotal?: number
): Promise<TalentClassificationResult> {
  const normalizedInput: TalentProfileInput =
    typeof input === "number"
      ? { score: resolveScore(input, maxOrTotal) }
      : {
          ...input,
          score: resolveScore(input, maxOrTotal) ?? input.score ?? null,
        };

  return classifyTalent(normalizedInput);
}