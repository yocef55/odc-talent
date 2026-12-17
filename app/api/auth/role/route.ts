import { NextRequest, NextResponse } from "next/server";
import {
  getDefaultRouteForRole,
  normalizeRole,
  ROLE_COOKIE_NAME,
} from "../../../../lib/auth-role";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const role = normalizeRole(body?.role);

    if (!role) {
      return NextResponse.json(
        { success: false, error: "Rôle invalide (admin, formateur, talent)." },
        { status: 400 }
      );
    }

    const res = NextResponse.json({
      success: true,
      role,
      redirectTo: getDefaultRouteForRole(role),
    });

    res.cookies.set(ROLE_COOKIE_NAME, role, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch {
    return NextResponse.json(
      { success: false, error: "Erreur lors de la mise à jour du rôle." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(ROLE_COOKIE_NAME);
  return res;
}