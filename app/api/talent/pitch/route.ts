import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return null;
  }
  return createClient(url, key);
}

async function handlePitchRequest(req: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: "Variables Supabase manquantes dans .env.local." },
        { status: 500 }
      );
    }

    const rawText = await req.text();
    let body: Record<string, unknown> = {};

    if (rawText) {
      try {
        body = JSON.parse(rawText);
      } catch {
        return NextResponse.json(
          { success: false, error: "Corps de requête JSON invalide." },
          { status: 400 }
        );
      }
    }

    const talentId = String(
      body.talent_id ?? body.talentId ?? body.id ?? ""
    ).trim();

    if (!talentId) {
      return NextResponse.json(
        { success: false, error: "Identifiant du talent (talent_id) manquant." },
        { status: 400 }
      );
    }

    const rawUrl = String(
      body.video_pitch_url ??
        body.videoPitchUrl ??
        body.video_url ??
        body.videoUrl ??
        body.url ??
        ""
    ).trim();

    const videoPitchUrl = rawUrl.length > 0 ? rawUrl : null;

    const { data, error } = await supabase
      .from("talents")
      .update({ video_pitch_url: videoPitchUrl })
      .eq("id", talentId)
      .select("id, video_pitch_url")
      .maybeSingle();

    if (error && error.message.toLowerCase().includes("video_pitch_url")) {
      const { data: existing, error: readErr } = await supabase
        .from("talents")
        .select("id, bio")
        .eq("id", talentId)
        .maybeSingle();

      if (readErr || !existing) {
        return NextResponse.json(
          {
            success: false,
            error: readErr?.message || `Talent "${talentId}" introuvable.`,
          },
          { status: 404 }
        );
      }

      const cleanedBio = String(existing.bio || "")
        .replace(/\s*—?\s*Pitch vidéo\s*:\s*\S+/gi, "")
        .trim();

      const nextBio = videoPitchUrl
        ? `${cleanedBio ? `${cleanedBio} — ` : ""}Pitch vidéo : ${videoPitchUrl}`
        : cleanedBio;

      const { error: bioErr } = await supabase
        .from("talents")
        .update({ bio: nextBio })
        .eq("id", talentId);

      if (bioErr) {
        return NextResponse.json(
          { success: false, error: `Erreur Supabase : ${bioErr.message}` },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        id: talentId,
        video_pitch_url: videoPitchUrl,
      });
    }

    if (error) {
      return NextResponse.json(
        { success: false, error: `Erreur Supabase : ${error.message}` },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: `Talent "${talentId}" introuvable dans Supabase.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      id: data.id,
      video_pitch_url: data.video_pitch_url,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erreur serveur lors de l'enregistrement du pitch vidéo.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  return handlePitchRequest(req);
}

export async function POST(req: NextRequest) {
  return handlePitchRequest(req);
}

export async function PUT(req: NextRequest) {
  return handlePitchRequest(req);
}