import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const DEFAULT_PITCH_URL = 'https://www.youtube.com/watch?v=VS2Ew8280d4';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

function clampScore(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === '') return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export async function POST(request: Request) {
  try {
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { success: false, error: 'Variables d’environnement Supabase manquantes.' },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Corps de requête JSON invalide.' },
        { status: 400 }
      );
    }

    const fullName =
      typeof body.full_name === 'string' ? body.full_name.trim() : '';

    if (!fullName) {
      return NextResponse.json(
        { success: false, error: 'Le nom complet du talent est obligatoire.' },
        { status: 400 }
      );
    }

    const rawPitchUrl =
      typeof body.video_pitch_url === 'string' ? body.video_pitch_url.trim() : '';
    const videoPitchUrl = rawPitchUrl !== '' ? rawPitchUrl : DEFAULT_PITCH_URL;

    const attendanceRate = clampScore(body.attendance_rate, 100);
    const scoreTech = clampScore(body.tech_score ?? body.score_tech, 80);
    const scoreDesign = clampScore(body.design_score ?? body.score_design, 75);
    const scorePitch = clampScore(body.pitch_score ?? body.score_pitch, 78);

    const talentInsert: Record<string, unknown> = {
      full_name: fullName,
      promo:
        typeof body.promo === 'string' && body.promo.trim()
          ? body.promo.trim()
          : 'Coding School 2026',
      bio: typeof body.bio === 'string' ? body.bio.trim() : null,
      is_bilingual: Boolean(body.is_bilingual),
      attendance_rate: attendanceRate,
      video_pitch_url: videoPitchUrl,
    };

    if (typeof body.avatar_url === 'string' && body.avatar_url.trim()) {
      talentInsert.avatar_url = body.avatar_url.trim();
    }

    const { data: createdTalent, error: talentError } = await supabase
      .from('talents')
      .insert(talentInsert)
      .select('*')
      .single();

    if (talentError || !createdTalent) {
      return NextResponse.json(
        {
          success: false,
          error: talentError?.message || 'Échec de création dans la table talents.',
        },
        { status: 500 }
      );
    }

    // Insertion des scores initiaux dans talent_scores
    const { data: createdScores, error: scoresError } = await supabase
      .from('talent_scores')
      .upsert(
        {
          talent_id: createdTalent.id,
          score_tech: scoreTech,
          score_design: scoreDesign,
          score_pitch: scorePitch,
          score_soft_skills: scoreDesign,
          score_agile: 75,
          stress_resilience: 75,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'talent_id' }
      )
      .select('*')
      .single();

    return NextResponse.json(
      {
        success: true,
        id: createdTalent.id,
        talent: {
          ...createdTalent,
          tech_score: createdScores?.score_tech ?? scoreTech,
          design_score: createdScores?.score_design ?? scoreDesign,
          pitch_score: createdScores?.score_pitch ?? scorePitch,
        },
        scoresWarning: scoresError ? scoresError.message : undefined,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Erreur interne lors de la création.';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}