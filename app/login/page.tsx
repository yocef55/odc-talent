"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getDefaultRouteForRole, UserRole } from "../../lib/auth-role";

function LoginRoleContent() {
  const searchParams = useSearchParams();
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectRole = async (role: UserRole) => {
    setLoadingRole(role);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ role }),
      });

      if (!res.ok) {
        throw new Error(`Erreur HTTP ${res.status}`);
      }

      const data = await res.json();
      const redirect = searchParams.get("redirect");
      const defaultRoute = data.redirectTo || getDefaultRouteForRole(role);

      // On n'honore ?redirect que s'il correspond au rôle choisi et ne boucle pas sur /login ou /test
      const isCompatibleRedirect =
        redirect &&
        redirect.startsWith("/") &&
        !redirect.startsWith("/api") &&
        redirect !== "/login" &&
        !redirect.startsWith("/login/") &&
        !redirect.startsWith("/test") &&
        (role !== "admin" || redirect.startsWith("/talent/search")) &&
        (role !== "formateur" || redirect.startsWith("/formateur/tests"));

      const target = isCompatibleRedirect ? redirect : defaultRoute;
      window.location.replace(target);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Impossible d'enregistrer le rôle."
      );
      setLoadingRole(null);
    }
  };

  return (
    <main className="min-h-screen bg-white text-black p-6 flex items-center justify-center">
      <div className="max-w-3xl w-full border-2 border-black p-8 rounded-none">
        <div className="inline-block bg-[#FF7900] text-black font-bold px-3 py-1 text-xs uppercase mb-4 rounded-none">
          Orange Digital Center — Contrôle d&apos;accès
        </div>
        <h1 className="text-2xl font-bold mb-2">Choisir un profil / rôle</h1>
        <p className="text-sm text-gray-700 mb-6">
          Sélectionne le profil avec lequel tu souhaites accéder à la plateforme.
        </p>

        {errorMsg && (
          <div className="mb-4 p-3 border-2 border-red-600 bg-red-50 text-red-700 text-xs font-bold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* FORMATEUR */}
          <div className="border-2 border-black p-5 rounded-none flex flex-col justify-between">
            <div>
              <h2 className="font-bold text-lg mb-1">Formateur / Coach</h2>
              <p className="text-xs text-gray-700 mb-4">
                Accès dédié à la gestion des tests (/formateur/tests).
              </p>
            </div>
            <button
              type="button"
              onClick={() => selectRole("formateur")}
              disabled={loadingRole !== null}
              className="w-full py-2.5 px-4 bg-black text-white font-bold text-sm rounded-none hover:bg-[#FF7900] hover:text-black cursor-pointer"
            >
              {loadingRole === "formateur" ? "Connexion..." : "Entrer comme Formateur"}
            </button>
          </div>

          {/* ADMIN */}
          <div className="border-2 border-black p-5 rounded-none flex flex-col justify-between">
            <div>
              <h2 className="font-bold text-lg mb-1">Admin</h2>
              <p className="text-xs text-gray-700 mb-4">
                Accès exclusif à la recherche de talents (/talent/search).
              </p>
            </div>
            <button
              type="button"
              onClick={() => selectRole("admin")}
              disabled={loadingRole !== null}
              className="w-full py-2.5 px-4 bg-[#FF7900] text-black font-bold text-sm rounded-none hover:brightness-95 cursor-pointer"
            >
              {loadingRole === "admin" ? "Connexion..." : "Entrer comme Admin"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginRolePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-white text-black p-6 flex items-center justify-center">
          <p className="text-sm font-bold">Chargement...</p>
        </main>
      }
    >
      <LoginRoleContent />
    </Suspense>
  );
}