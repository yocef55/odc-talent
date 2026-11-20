import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false },
      })
    : null;

function normId(val: unknown): string {
  return String(val ?? '').trim().toLowerCase();
}

function toIntOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const _noCache = searchParams.get('t') || '';

    if (!supabase) {
      return NextResponse.json(
        { success: false, error: 'Variables Supabase manquantes dans .env.local' },
        { status: 500 }
      );
    }

    const { data: talentsData, error: talentsErr } = await supabase
      .from('talents')
      .select('*');

    if (talentsErr) {
      return NextResponse.json(
        {
          success: false,
          error: `Lecture talents : ${talentsErr.message}`,
          details: talentsErr.details,
          hint: talentsErr.hint,
          code: talentsErr.code,
        },
        { status: 500 }
      );
    }

    const { data: scoresData, error: scoresErr } = await supabase
      .from('talent_scores')
      .select('*');

    if (scoresErr) {
      return NextResponse.json(
        {
          success: false,
          error: `Lecture talent_scores : ${scoresErr.message}`,
          details: scoresErr.details,
          hint: scoresErr.hint,
          code: scoresErr.code,
        },
        { status: 400 }
      );
    }

    const { data: tagsData, error: tagsErr } = await supabase
      .from('talent_tags')
      .select('*');

    const talents = Array.isArray(talentsData) ? talentsData : [];
    const scoresList = Array.isArray(scoresData) ? scoresData : [];
    const scoresMap = new Map<string, any>();
    const tagsMap = new Map<string, string[]>();

    for (const s of scoresList) {
      const key = normId(s?.talent_id);
      if (key) {
        scoresMap.set(key, s);
      }
    }

    if (!tagsErr && Array.isArray(tagsData)) {
      for (const row of tagsData) {
        const key = normId(row?.talent_id);
        if (!key) continue;
        const current = tagsMap.get(key) || [];
        const tagLabel = row.tag_name ?? row.label ?? row.name;
        if (tagLabel) current.push(String(tagLabel));
        tagsMap.set(key, current);
      }
    }

    const enriched = talents.map((t) => {
      const key = normId(t.id);
      const s = scoresMap.get(key);
      const tTags = tagsMap.get(key);

      return {
        ...t,
        tech_score: toIntOrNull(s?.score_tech),
        design_score: toIntOrNull(
          s?.score_design !== null && s?.score_design !== undefined
            ? s.score_design
            : s?.score_soft_skills
        ),
        pitch_score: toIntOrNull(s?.score_pitch),
        soft_skills_score: toIntOrNull(s?.score_soft_skills),
        agile_score: toIntOrNull(s?.score_agile),
        stress_resilience: toIntOrNull(s?.stress_resilience),
        tags: tTags && tTags.length > 0 ? tTags : undefined,
      };
    });

    return NextResponse.json(
      {
        success: true,
        talents: enriched,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erreur serveur GET /api/evaluate' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: 'Variables Supabase manquantes dans .env.local' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const {
      talent_id,
      bio,
      score_tech,
      tech_score,
      score_soft_skills,
      score_design,
      design_score,
      score_pitch,
      pitch_score,
      score_agile,
      stress_resilience,
      attendance_rate,
      is_bilingual,
      badges,
    } = body;

    if (!talent_id) {
      return NextResponse.json(
        { success: false, error: 'Veuillez sélectionner un talent' },
        { status: 400 }
      );
    }

    const cleanTalentId = String(talent_id).trim();

    const talentUpdatePayload: Record<string, any> = {};
    if (attendance_rate !== undefined && attendance_rate !== null && attendance_rate !== '') {
      const attNum = Number(attendance_rate);
      if (Number.isFinite(attNum)) {
        talentUpdatePayload.attendance_rate = Math.round(attNum);
      }
    }
    if (typeof is_bilingual === 'boolean') {
      talentUpdatePayload.is_bilingual = is_bilingual;
    }
    if (typeof bio === 'string') {
      talentUpdatePayload.bio = bio;
    }

    if (Object.keys(talentUpdatePayload).length > 0) {
      const { data: updatedTalent, error: talentError } = await supabase
        .from('talents')
        .update(talentUpdatePayload)
        .eq('id', cleanTalentId)
        .select('id');

      if (talentError) {
        return NextResponse.json(
          {
            success: false,
            error: `Update talents : ${talentError.message}`,
            details: talentError.details,
            hint: talentError.hint,
            code: talentError.code,
          },
          { status: 500 }
        );
      }

      if (!updatedTalent || updatedTalent.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Aucune ligne mise à jour dans talents pour id=${cleanTalentId}.`,
          },
          { status: 403 }
        );
      }
    }

    const rawTech = score_tech ?? tech_score;
    const rawDesign = score_design ?? design_score ?? score_soft_skills;
    const rawPitch = score_pitch ?? pitch_score;

    const scorePayload: Record<string, any> = {
      talent_id: cleanTalentId,
      updated_at: new Date().toISOString(),
    };

    const parsedTech = toIntOrNull(rawTech);
    const parsedDesign = toIntOrNull(rawDesign);
    const parsedPitch = toIntOrNull(rawPitch);
    const parsedSoft = toIntOrNull(score_soft_skills ?? parsedDesign);
    const parsedAgile = toIntOrNull(score_agile);
    const parsedStress = toIntOrNull(stress_resilience);

    if (parsedTech !== null) scorePayload.score_tech = parsedTech;
    if (parsedDesign !== null) scorePayload.score_design = parsedDesign;
    if (parsedPitch !== null) scorePayload.score_pitch = parsedPitch;
    if (parsedSoft !== null) scorePayload.score_soft_skills = parsedSoft;
    if (parsedAgile !== null) scorePayload.score_agile = parsedAgile;
    if (parsedStress !== null) scorePayload.stress_resilience = parsedStress;

    const { data: savedScores, error: scoreError } = await supabase
      .from('talent_scores')
      .upsert(scorePayload, { onConflict: 'talent_id' })
      .select('*');

    if (scoreError) {
      return NextResponse.json(
        {
          success: false,
          error: `Enregistrement talent_scores : ${scoreError.message}`,
          details: scoreError.details,
          hint: scoreError.hint,
          code: scoreError.code,
        },
        { status: 500 }
      );
    }

    if (Array.isArray(badges)) {
      await supabase.from('talent_tags').delete().eq('talent_id', cleanTalentId);

      if (badges.length > 0) {
        const tagsToInsert = badges
          .filter((b: unknown) => typeof b === 'string' && b.trim().length > 0)
          .map((badgeName: string) => ({
            talent_id: cleanTalentId,
            tag_name: badgeName.trim(),
          }));

        if (tagsToInsert.length > 0) {
          await supabase.from('talent_tags').insert(tagsToInsert);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Évaluation enregistrée avec succès !',
      savedScores: savedScores?.[0] ?? null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erreur serveur POST /api/evaluate' },
      { status: 500 }
    );
  }
}