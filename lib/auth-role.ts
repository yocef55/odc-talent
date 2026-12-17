export type UserRole = "admin" | "formateur" | "talent";

export const ROLE_COOKIE_NAME = "odc_user_role";

export function normalizeRole(value: unknown): UserRole | null {
  if (typeof value !== "string") return null;
  const v = value.toLowerCase().trim();
  if (v === "admin" || v === "administrateur") return "admin";
  if (v === "formateur" || v === "coach" || v === "trainer") return "formateur";
  if (v === "talent" || v === "apprenant" || v === "beneficiaire") return "talent";
  return null;
}

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/talent/search";
    case "formateur":
      return "/formateur/tests";
    case "talent":
      return "/test";
  }
}

export function isRouteAllowedForRole(role: UserRole, pathname: string): boolean {
  const path = pathname.toLowerCase();

  if (path === "/login" || path.startsWith("/login/") || path.startsWith("/api/auth")) {
    return true;
  }

  // TALENT : uniquement les pages de test (/test et sous-routes)
  if (role === "talent") {
    return path === "/test" || path.startsWith("/test/");
  }

  // ADMIN : uniquement l'interface de recherche (/talent/search)
  if (role === "admin") {
    return path === "/talent/search" || path.startsWith("/talent/search/");
  }

  // FORMATEUR : uniquement /formateur/tests
  if (role === "formateur") {
    return path === "/formateur/tests" || path.startsWith("/formateur/tests/");
  }

  return false;
}