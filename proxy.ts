import { NextRequest, NextResponse } from "next/server";
import {
  getDefaultRouteForRole,
  isRouteAllowedForRole,
  normalizeRole,
  ROLE_COOKIE_NAME,
  UserRole,
} from "./lib/auth-role";

const PUBLIC_ASSET_EXTENSION_REGEX =
  /\.(?:webp|png|jpg|jpeg|gif|svg|ico|css|js|map|woff2?|ttf|eot|txt|xml|json)$/i;

function isPublicTestPath(pathname: string): boolean {
  return pathname === "/test" || pathname.startsWith("/test/");
}

function isStaticAssetPath(pathname: string): boolean {
  return (
    pathname === "/logo.webp" ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/icon") ||
    PUBLIC_ASSET_EXTENSION_REGEX.test(pathname)
  );
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Toujours laisser passer les routes API, les fichiers statiques (dont /logo.webp) et /login
  if (
    pathname.startsWith("/api") ||
    isStaticAssetPath(pathname) ||
    pathname === "/login" ||
    pathname.startsWith("/login/")
  ) {
    return NextResponse.next();
  }

  // Accès direct aux liens de test (/test/...) : pose le cookie "talent" si nécessaire
  if (isPublicTestPath(pathname)) {
    const res = NextResponse.next();
    const currentRole = normalizeRole(req.cookies.get(ROLE_COOKIE_NAME)?.value);

    if (currentRole !== "talent") {
      res.cookies.set(ROLE_COOKIE_NAME, "talent", {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return res;
  }

  const cookieRole = normalizeRole(req.cookies.get(ROLE_COOKIE_NAME)?.value);

  // Aucun rôle actif : redirection vers /login avec conservation de la destination
  if (!cookieRole) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const activeRole: UserRole = cookieRole;

  // Vérification du périmètre strict du rôle (talent, formateur, admin)
  if (!isRouteAllowedForRole(activeRole, pathname)) {
    return NextResponse.redirect(new URL(getDefaultRouteForRole(activeRole), req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|icon.png).*)"],
};