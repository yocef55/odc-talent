import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) return null;
  return createClient(url, key);
}

interface TalentRow {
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
  score?: number | null;
  level?: string | null;
  [key: string]: unknown;
}

function normalizeText(input: unknown): string {
  if (!input) return "";
  const raw = Array.isArray(input) ? input.join(" ") : String(input);
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractKeywords(prompt: string): string[] {
  const clean = normalizeText(prompt);
  const stopWords = new Set([
    "je",
    "tu",
    "il",
    "elle",
    "nous",
    "vous",
    "ils",
    "elles",
    "un",
    "une",
    "des",
    "le",
    "la",
    "les",
    "de",
    "du",
    "et",
    "ou",
    "qui",
    "que",
    "pour",
    "avec",
    "sur",
    "dans",
    "en",
    "au",
    "aux",
    "trouve",
    "trouver",
    "cherche",
    "chercher",
    "avoir",
    "ont",
    "est",
    "sont",
    "talent",
    "talents",
    "apprenant",
    "apprenants",
    "beneficiaire",
    "beneficiaires",
    "profil",
    "profils",
    "maitrise",
    "maitrisent",
    "reussi",
    "reussie",
    "reussies",
    "valide",
    "validee",
    "valides",
    "test",
    "tests",
    "competence",
    "competences",
  ]);

  const tokens = clean
    .split(/[^a-z0-9.+#]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const expanded = new Set<string>(tokens);

  if (clean.includes("full stack") || clean.includes("fullstack")) {
    expanded.add("full stack");
    expanded.add("fullstack");
    expanded.add("react");
    expanded.add("angular");
    expanded.add("node");
  }
  if (
    clean.includes("front end") ||
    clean.includes("frontend") ||
    clean.includes("front")
  ) {
    expanded.add("front end");
    expanded.add("frontend");
    expanded.add("react");
    expanded.add("angular");
  }
  if (
    clean.includes("back end") ||
    clean.includes("backend") ||
    clean.includes("back")
  ) {
    expanded.add("back end");
    expanded.add("backend");
    expanded.add("java");
    expanded.add("spring");
    expanded.add("sql");
  }
  if (clean.includes("react")) {
    expanded.add("react");
    expanded.add("front end react");
  }
  if (clean.includes("angular")) {
    expanded.add("angular");
    expanded.add("front end angular");
  }
  if (clean.includes("java")) {
    expanded.add("java");
    expanded.add("back end");
  }
  if (
    clean.includes("marketing") ||
    clean.includes("seo") ||
    clean.includes("digital")
  ) {
    expanded.add("marketing");
    expanded.add("seo");
    expanded.add("marketing digital seo");
  }

  return Array.from(expanded);
}

function inferRoleFromText(text: string): string | null {
  const n = normalizeText(text);
  if (!n) return null;
  if (n.includes("full stack") || n.includes("fullstack")) return "Full Stack";
  if (n.includes("react")) return "Front End React";
  if (n.includes("angular")) return "Front End Angular";
  if (n.includes("front end") || n.includes("frontend")) return "Front End";
  if (
    n.includes("back end") ||
    n.includes("backend") ||
    n.includes("java") ||
    n.includes("spring") ||
    n.includes("node") ||
    n.includes("sql") ||
    n.includes("php")
  ) {
    return "Back End";
  }
  if (n.includes("seo") || n.includes("marketing")) {
    return "Marketing Digital SEO";
  }
  return null;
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
    const prompt = String(body.prompt || "").trim();

    if (!prompt) {
      return NextResponse.json(
        { success: false, error: "Veuillez saisir un prompt de recherche." },
        { status: 400 }
      );
    }

    const [
      { data: talentsData, error: tError },
      { data: subsData, error: sError },
      { data: assessData },
    ] = await Promise.all([
      supabase.from("talents").select("*").limit(2000),
      supabase.from("assessment_submissions").select("*").limit(2000),
      supabase.from("assessments").select("id, title, theme").limit(500),
    ]);

    if (tError) {
      return NextResponse.json(
        { success: false, error: `Erreur talents : ${tError.message}` },
        { status: 500 }
      );
    }

    if (sError) {
      return NextResponse.json(
        { success: false, error: `Erreur soumissions : ${sError.message}` },
        { status: 500 }
      );
    }

    const assessMap = new Map<string, { title: string; theme: string }>();
    if (Array.isArray(assessData)) {
      for (const a of assessData) {
        assessMap.set(String(a.id), {
          title: String(a.title || ""),
          theme: String(a.theme || ""),
        });
      }
    }

    const submittedTalentIds = new Set<string>();
    const bestByTalent = new Map<
      string,
      {
        score: number;
        level: string;
        role: string | null;
        themes: string[];
        passedAny: boolean;
      }
    >();

    if (Array.isArray(subsData)) {
      for (const s of subsData) {
        const tid = String(s.talent_id || "");
        if (!tid) continue;
        submittedTalentIds.add(tid);

        const linkedAssess = s.assessment_id
          ? assessMap.get(String(s.assessment_id))
          : undefined;

        const themeStr = String(s.test_theme || linkedAssess?.theme || "");
        const titleStr = String(s.test_title || linkedAssess?.title || "");
        const sc = Number(s.score || 0);
        const passed = Boolean(s.passed) || sc >= 65;

        const inferredRole =
          (s.qualified_role ? String(s.qualified_role) : null) ||
          (passed ? inferRoleFromText(`${themeStr} ${titleStr}`) : null);

        const prev = bestByTalent.get(tid);
        const themes = Array.from(
          new Set([...(prev?.themes || []), themeStr, titleStr].filter(Boolean))
        );

        if (!prev || sc > prev.score) {
          bestByTalent.set(tid, {
            score: sc,
            level: String(s.level || ""),
            role: inferredRole || prev?.role || null,
            themes,
            passedAny: Boolean(prev?.passedAny) || passed,
          });
        } else {
          prev.role = inferredRole || prev.role;
          prev.themes = themes;
          prev.passedAny = prev.passedAny || passed;
        }
      }
    }

    // S'assurer que tous les talents ayant une soumission sont bien chargés même au-delà de la limite de la requête principale
    const talentMap = new Map<string, TalentRow>();
    for (const row of (talentsData || []) as TalentRow[]) {
      if (row?.id) talentMap.set(String(row.id), row);
    }

    const missingIds = Array.from(submittedTalentIds).filter(
      (id) => !talentMap.has(id)
    );
    if (missingIds.length > 0) {
      const { data: extraTalents } = await supabase
        .from("talents")
        .select("*")
        .in("id", missingIds);
      for (const row of (extraTalents || []) as TalentRow[]) {
        if (row?.id) talentMap.set(String(row.id), row);
      }
    }

    const allTalents = Array.from(talentMap.values());
    const keywords = extractKeywords(prompt);
    const wantsValidatedOnly =
      normalizeText(prompt).includes("valide") ||
      normalizeText(prompt).includes("reussi");

    const scoredTalents = allTalents
      .map((t) => {
        const subInfo = bestByTalent.get(String(t.id));
        const resolvedRole =
          t.qualified_role ||
          subInfo?.role ||
          (subInfo?.passedAny
            ? inferRoleFromText(
                `${subInfo.themes.join(" ")} ${t.specialty || ""}`
              )
            : null);

        const existingSkillsArr = Array.isArray(t.skills)
          ? t.skills.map(String)
          : typeof t.skills === "string" && t.skills.trim()
          ? t.skills
              .split(/[,;|/]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

        const mergedSkills = Array.from(
          new Set([
            ...existingSkillsArr,
            ...(resolvedRole ? [resolvedRole] : []),
            ...(subInfo?.themes || []),
          ])
        );

        const qualifiedRoleBlob = normalizeText(resolvedRole || "");
        const skillsBlob = normalizeText(mergedSkills);
        const themesBlob = normalizeText(subInfo?.themes || []);
        const specialtyBlob = normalizeText(t.specialty);
        const bioBlob = normalizeText(
          `${t.full_name || ""} ${t.socio_category || ""} ${
            t.university || ""
          } ${t.promo || ""} ${t.location || ""} ${t.city || ""}`
        );

        const matchedKeywords: string[] = [];
        let matchScore = 0;

        for (const kw of keywords) {
          if (!kw) continue;
          if (
            qualifiedRoleBlob.includes(kw) ||
            skillsBlob.includes(kw) ||
            themesBlob.includes(kw) ||
            specialtyBlob.includes(kw) ||
            bioBlob.includes(kw)
          ) {
            matchedKeywords.push(kw);
            matchScore += qualifiedRoleBlob.includes(kw) ? 40 : 25;
          }
        }

        if (matchScore === 0 && wantsValidatedOnly && subInfo?.passedAny) {
          matchScore = 15;
          matchedKeywords.push("test réussi");
        }

        const resolvedScore =
          typeof subInfo?.score === "number"
            ? subInfo.score
            : typeof t.score === "number"
            ? t.score
            : null;

        if (matchScore > 0 && resolvedScore && resolvedScore > 0) {
          matchScore += Math.round(resolvedScore * 0.15);
        }

        return {
          ...t,
          skills: mergedSkills,
          qualified_role: resolvedRole,
          best_test_score: resolvedScore,
          best_test_level: subInfo?.level || t.level || null,
          matched_keywords: matchedKeywords,
          relevance_score: matchScore,
        };
      })
      .filter((t) => t.relevance_score > 0)
      .sort((a, b) => b.relevance_score - a.relevance_score);

    return NextResponse.json({
      success: true,
      prompt,
      summary: `Critères analysés : ${keywords.join(", ") || "profils validés"}`,
      keywords,
      count: scoredTalents.length,
      talents: scoredTalents,
      debug: {
        talentsLoaded: allTalents.length,
        submissionsLoaded: Array.isArray(subsData) ? subsData.length : 0,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erreur lors de la recherche par prompt.",
      },
      { status: 500 }
    );
  }
}