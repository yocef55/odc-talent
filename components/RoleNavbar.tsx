"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { normalizeRole, ROLE_COOKIE_NAME, UserRole } from "../lib/auth-role";

interface RoleNavbarProps {
  role?: UserRole;
  userLabel?: string;
}

function readRoleFromDocumentCookie(): UserRole {
  if (typeof document === "undefined") return "talent";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${ROLE_COOKIE_NAME}=`));
  const rawValue = match ? decodeURIComponent(match.split("=")[1]) : undefined;
  return normalizeRole(rawValue) ?? "talent";
}

export function RoleNavbar({ role, userLabel }: RoleNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [activeRole, setActiveRole] = useState<UserRole>(role ?? "talent");

  useEffect(() => {
    setActiveRole(role ?? readRoleFromDocumentCookie());
  }, [role, pathname]);

  const isCandidateTestRoute = pathname?.startsWith("/test") ?? false;
  const hideRoleSwitcher = activeRole === "talent" || isCandidateTestRoute;

  const handleLogout = async () => {
    document.cookie = `${ROLE_COOKIE_NAME}=; path=/; max-age=0`;
    setActiveRole("talent");
    await fetch("/api/auth/role", { method: "DELETE" }).catch(() => null);
    router.push("/login");
    router.refresh();
  };

  const homeHref =
    activeRole === "formateur"
      ? "/formateur/tests"
      : activeRole === "admin"
        ? "/talent/search"
        : "/test";

  return (
    <header className="w-full bg-black text-white border-b-4 border-[#FF7900]">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          {/* LOGO ORANGE DIGITAL CENTER */}
          <Link
            href={homeHref}
            className="flex items-center gap-3 shrink-0 group focus:outline-none"
            aria-label="Orange Digital Center"
          >
            <img
              src="/logo.webp"
              alt="Logo Orange"
              width={40}
              height={40}
              className="w-10 h-10 object-contain shrink-0 block"
            />
            <span className="flex flex-col leading-tight">
              <span className="font-bold tracking-tight text-sm sm:text-base text-white group-hover:text-[#FF7900] transition">
                Orange Digital Center
              </span>
              <span className="text-[11px] uppercase tracking-wider text-gray-400 hidden sm:inline">
                Qualification Talents
              </span>
            </span>
          </Link>

          {/* TALENT : uniquement /test */}
          {activeRole === "talent" && (
            <nav className="flex items-center gap-4 text-sm font-bold">
              <Link
                href="/test"
                className={`px-3 py-1.5 rounded-none transition ${
                  pathname.startsWith("/test")
                    ? "bg-[#FF7900] text-black"
                    : "text-white hover:text-[#FF7900]"
                }`}
              >
                Passer mon test
              </Link>
            </nav>
          )}

          {/* FORMATEUR : uniquement /formateur/tests */}
          {activeRole === "formateur" && !isCandidateTestRoute && (
            <nav className="flex items-center gap-4 text-sm font-bold">
              <Link
                href="/formateur/tests"
                className={`px-3 py-1.5 rounded-none transition ${
                  pathname.startsWith("/formateur/tests")
                    ? "bg-[#FF7900] text-black"
                    : "text-white hover:text-[#FF7900]"
                }`}
              >
                Tests
              </Link>
            </nav>
          )}

          {/* ADMIN : uniquement /talent/search */}
          {activeRole === "admin" && !isCandidateTestRoute && (
            <nav className="flex items-center gap-4 text-sm font-bold">
              <Link
                href="/talent/search"
                className={`px-3 py-1.5 rounded-none transition ${
                  pathname.startsWith("/talent/search")
                    ? "bg-[#FF7900] text-black"
                    : "text-white hover:text-[#FF7900]"
                }`}
              >
                Recherche Talents
              </Link>
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs font-bold shrink-0">
          <span className="px-2.5 py-1 bg-[#FF7900] text-black uppercase rounded-none">
            {activeRole === "formateur"
              ? "Formateur / Coach"
              : activeRole === "talent"
                ? "Candidat"
                : activeRole}
          </span>
          {userLabel && <span className="text-gray-300 hidden sm:inline">{userLabel}</span>}
          {!hideRoleSwitcher && (
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 border border-white text-white hover:bg-white hover:text-black rounded-none cursor-pointer"
            >
              Changer de rôle
            </button>
          )}
        </div>
      </div>
    </header>
  );
}