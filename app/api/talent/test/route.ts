import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { classifyOnPassedTest } from "@/lib/talent-classifier";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) return null;
  return createClient(url, key);
}

function getLevel(score: number): string {
  if (score >= 85) return "Expert";
  if (score >= 65) return "Avancé";
  if (score >= 40) return "Intermédiaire";
  return "Débutant";
}

function phoneVariants(rawPhone: string): string[] {
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return [];
  const set = new Set<string>([rawPhone.trim(), digits]);
  if (digits.startsWith("0") && digits.length >= 9) {
    set.add(digits.slice(1));
    set.add(`212${digits.slice(1)}`);
    set.add(`+212${digits.slice(1)}`);
  } else if (digits.startsWith("212") && digits.length >= 11) {
    const local = `0${digits.slice(3)}`;
    set.add(local);
    set.add(digits.slice(3));
    set.add(`+${digits}`);
  } else if (digits.length === 9 && /^[5-7]/.test(digits)) {
    set.add(`0${digits}`);
    set.add(`212${digits}`);
  }
  return Array.from(set);
}

function mergeSkillsList(existing: unknown, added: string[]): string[] {
  const baseList: string[] = Array.isArray(existing)
    ? existing.map((item) => String(item).trim()).filter(Boolean)
    : typeof existing === "string"
      ? existing
          .split(/[,;|/]+/)
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

  const seen = new Set<string>();
  const merged: string[] = [];

  for (const item of [...baseList, ...added]) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }

  return merged;
}

export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: "Configuration Supabase manquante." },
        { status: 500 }
      );
    }

    const identifier = String(
      req.nextUrl.searchParams.get("identifier") || ""
    ).trim();

    if (!identifier) {
      return NextResponse.json(
        { success: false, error: "Identifiant requis." },
        { status: 400 }
      );
    }

    const lower = identifier.toLowerCase();

    if (lower.includes("@")) {
      const { data, error } = await supabase
        .from("talents")
        .select("*")
        .ilike("email", lower)
        .limit(1)
        .maybeSingle();

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 500 }
        );
      }
      if (!data) {
        return NextResponse.json(
          { success: false, error: "Aucun bénéficiaire trouvé avec cet e-mail." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, talent: data });
    }

    const variants = phoneVariants(identifier);
    const { data: allRows, error } = await supabase
      .from("talents")
      .select("*")
      .not("phone", "is", null)
      .range(0, 9999);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const matched = (allRows || []).find((row) => {
      const rowDigits = String(row.phone || "").replace(/\D/g, "");
      if (!rowDigits) return false;
      return variants.some((v) => {
        const vDigits = v.replace(/\D/g, "");
        return (
          String(row.phone || "").trim() === v ||
          (vDigits &&
            (rowDigits === vDigits ||
              rowDigits.endsWith(vDigits) ||
              vDigits.endsWith(rowDigits)))
        );
      });
    });

    if (!matched) {
      return NextResponse.json(
        {
          success: false,
          error: "Aucun bénéficiaire trouvé avec ce numéro de téléphone.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, talent: matched });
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
    const talentId = String(body.talentId || "").trim();
    const assessmentId = body.assessmentId ? String(body.assessmentId) : null;
    const score = Math.max(0, Math.min(100, Number(body.score ?? 0)));
    const correctCount = Number(body.correctCount ?? 0);
    const totalQuestions = Number(body.totalQuestions ?? 0);
    const level = String(body.level || getLevel(score));
    const passThreshold = Number(body.passThreshold ?? 65);

    if (!talentId) {
      return NextResponse.json(
        { success: false, error: "talentId manquant." },
        { status: 400 }
      );
    }

    const { data: talentRow, error: tErr } = await supabase
      .from("talents")
      .select("*")
      .eq("id", talentId)
      .maybeSingle();

    if (tErr || !talentRow) {
      return NextResponse.json(
        {
          success: false,
          error: tErr?.message || "Bénéficiaire introuvable dans talents.",
        },
        { status: 404 }
      );
    }

    let testTheme = String(body.testTheme || "").trim();
    let testTitle = String(body.testTitle || "").trim();

    if (assessmentId && (!testTheme || !testTitle)) {
      const { data: assessRow } = await supabase
        .from("assessments")
        .select("title, theme")
        .eq("id", assessmentId)
        .maybeSingle();

      if (assessRow) {
        if (!testTheme) testTheme = String(assessRow.theme || "");
        if (!testTitle) testTitle = String(assessRow.title || "");
      }
    }

    const classification = await classifyOnPassedTest({
      fullName: talentRow.full_name,
      bio: talentRow.bio,
      skills: talentRow.skills,
      experienceYears: talentRow.experience_years,
      score,
      testTheme,
      testTitle,
      pitchSummary: body.pitchSummary,
    });

    const passed = score >= passThreshold;
    const qualifiedRole = classification.qualifiedRole || talentRow.qualified_role || null;
    const updatedSkills = mergeSkillsList(talentRow.skills, classification.skills || []);

    if (assessmentId) {
      await supabase.from("assessment_submissions").upsert(
        {
          assessment_id: assessmentId,
          talent_id: talentId,
          score,
          level,
          correct_count: correctCount,
          total_questions: totalQuestions,
          test_theme: testTheme || null,
          test_title: testTitle || null,
          passed,
          qualified_role: qualifiedRole,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "assessment_id,talent_id" }
      );
    }

    const talentUpdate: Record<string, unknown> = {
      score,
      level,
    };

    if (passed) {
      if (qualifiedRole) {
        talentUpdate.qualified_role = qualifiedRole;
      }
      if (updatedSkills.length > 0) {
        talentUpdate.skills = updatedSkills;
      }
    }

    const { data: updatedTalent, error: updErr } = await supabase
      .from("talents")
      .update(talentUpdate)
      .eq("id", talentId)
      .select("*")
      .maybeSingle();

    if (updErr) {
      return NextResponse.json(
        { success: false, error: updErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      score,
      level,
      passed,
      qualifiedRole,
      skills: updatedSkills,
      classification,
      talent: updatedTalent || talentRow,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erreur lors de l'enregistrement du test.",
      },
      { status: 500 }
    );
  }
}