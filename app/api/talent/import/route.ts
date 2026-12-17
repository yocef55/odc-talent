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

interface IncomingLearner {
  full_name?: string;
  first_name?: string;
  last_name?: string;
  gender?: string;
  age_range?: string;
  socio_category?: string;
  university?: string;
  specialty?: string;
  email?: string;
  phone?: string;
  location?: string;
  promo?: string;
  city?: string;
  bio?: string;
  is_bilingual?: boolean | string;
  tags?: string[] | string;
  skills?: string[] | string;
  video_url?: string;
}

function cleanPhone(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  return trimmed || null;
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
    const rawList: IncomingLearner[] = Array.isArray(body?.learners)
      ? body.learners
      : Array.isArray(body?.talents)
      ? body.talents
      : Array.isArray(body)
      ? body
      : [];

    if (rawList.length === 0) {
      return NextResponse.json(
        { success: false, error: "Aucun apprenant valide à importer." },
        { status: 400 }
      );
    }

    const cleaned = rawList
      .map((item) => {
        const firstName = String(item.first_name || "").trim();
        const lastName = String(item.last_name || "").trim();
        const fullName =
          String(item.full_name || "").trim() ||
          [firstName, lastName].filter(Boolean).join(" ");

        const email = String(item.email || "").trim().toLowerCase() || null;
        const phone = cleanPhone(item.phone);
        const gender = String(item.gender || "").trim() || null;
        const ageRange = String(item.age_range || "").trim() || null;
        const socioCategory = String(item.socio_category || "").trim() || null;
        const university = String(item.university || "").trim() || null;
        const specialty = String(item.specialty || "").trim() || null;
        const location = String(item.location || "").trim() || null;
        const bio = String(item.bio || "").trim() || null;
        const videoUrl = String(item.video_url || "").trim() || null;

        const promo =
          String(item.promo || "").trim() ||
          location ||
          university ||
          "Promotion ODC";

        const city =
          String(item.city || "").trim() ||
          (location?.toUpperCase().includes("ODC") ? "Casablanca" : null);

        const rawSkills = item.skills ?? item.tags;
        const skills = Array.isArray(rawSkills)
          ? rawSkills.map(String).filter(Boolean)
          : typeof rawSkills === "string" && rawSkills.trim()
          ? rawSkills
              .split(/[,;|/]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : specialty
          ? specialty
              .split(/[,;|/]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

        if (!fullName && !email && !phone) return null;

        const row: Record<string, unknown> = {
          full_name: fullName || email || phone || "Apprenant ODC",
          email,
          phone,
          promo,
        };

        if (firstName) row.first_name = firstName;
        if (lastName) row.last_name = lastName;
        if (gender) row.gender = gender;
        if (ageRange) row.age_range = ageRange;
        if (socioCategory) row.socio_category = socioCategory;
        if (university) row.university = university;
        if (specialty) row.specialty = specialty;
        if (location) row.location = location;
        if (city) row.city = city;
        if (bio) row.bio = bio;
        if (videoUrl) row.video_url = videoUrl;
        if (typeof item.is_bilingual === "boolean") {
          row.is_bilingual = item.is_bilingual;
        } else if (typeof item.is_bilingual === "string" && item.is_bilingual.trim()) {
          const val = item.is_bilingual.trim().toLowerCase();
          row.is_bilingual = ["oui", "yes", "true", "1", "bilingue"].includes(val);
        }
        if (skills.length > 0) row.skills = skills;

        return row;
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (cleaned.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Aucune ligne exploitable trouvée dans le fichier.",
        },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("talents")
      .insert(cleaned)
      .select("id, full_name, email, phone, promo");

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const count = Array.isArray(data) ? data.length : cleaned.length;

    return NextResponse.json({
      success: true,
      insertedCount: count,
      importedCount: count,
      talents: data || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error ? err.message : "Erreur serveur lors de l'import.",
      },
      { status: 500 }
    );
  }
}