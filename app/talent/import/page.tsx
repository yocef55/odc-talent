"use client";

import React, { useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import OdcNavbar from "@/components/OdcNavbar";

interface ParsedLearner {
  first_name: string;
  last_name: string;
  full_name: string;
  gender: string;
  age_range: string;
  socio_category: string;
  university: string;
  specialty: string;
  email: string;
  phone: string;
  location: string;
  promo: string;
  skills: string;
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pickField(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    const normCandidate = normalizeHeader(candidate);
    const found = entries.find(([k]) => normalizeHeader(k) === normCandidate);
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return "";
}

export default function TalentImportPage() {
  const [defaultPromo, setDefaultPromo] = useState("ODC Club SM");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedLearner[]>([]);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleDownloadTemplate = () => {
    const sample = [
      {
        Name: "Hamza",
        "Last name": "Achnaoui",
        Gender: "H",
        Age: "15 - 24 years",
        "socio-professional category": "Etudiant (e)",
        "if student,specify university": "Faculté Bn Msik",
        "if student, specify the specialty": "Business administration",
        "e-mail": "ha.achnaoui@gmail.com",
        "Phone Number": "649035496",
        Lieu: "ODC Club SM",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sample);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Bénéficiaires");
    XLSX.writeFile(workbook, "modele_beneficiaires_odc.xlsx");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    setSuccessMsg("");
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        firstSheet,
        { defval: "" }
      );

      const mapped: ParsedLearner[] = rawRows
        .map((r) => {
          const firstName = pickField(r, [
            "name",
            "prenom",
            "first name",
            "firstname",
          ]);
          const lastName = pickField(r, [
            "last name",
            "lastname",
            "nom",
            "nom de famille",
          ]);
          const fullName =
            pickField(r, [
              "full name",
              "fullname",
              "nom complet",
              "apprenant",
              "beneficiaire",
            ]) || [firstName, lastName].filter(Boolean).join(" ");

          const gender = pickField(r, ["gender", "genre", "sexe"]);
          const ageRange = pickField(r, ["age", "tranche d age", "age range"]);
          const socioCategory = pickField(r, [
            "socio professional category",
            "categorie socioprofessionnelle",
            "statut",
          ]);
          const university = pickField(r, [
            "if student specify university",
            "university",
            "universite",
            "ecole",
          ]);
          const specialty = pickField(r, [
            "if student specify the specialty",
            "specialty",
            "specialite",
            "filiere",
          ]);
          const email = pickField(r, ["e mail", "email", "mail", "courriel"]);
          const phone = pickField(r, [
            "phone number",
            "phone",
            "telephone",
            "tel",
            "mobile",
          ]);
          const location = pickField(r, ["lieu", "location", "centre", "site"]);
          const promo =
            pickField(r, ["promo", "promotion", "cohorte"]) ||
            location ||
            defaultPromo;

          if (!fullName && !email && !phone) return null;

          return {
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            gender,
            age_range: ageRange,
            socio_category: socioCategory,
            university,
            specialty,
            email,
            phone,
            location,
            promo,
            skills: specialty,
          };
        })
        .filter((item): item is ParsedLearner => item !== null);

      if (mapped.length === 0) {
        setError(
          "Aucune ligne valide détectée. Vérifiez les colonnes Name, Last name, e-mail ou Phone Number."
        );
        setRows([]);
        return;
      }

      setRows(mapped);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de lire ce fichier Excel/CSV."
      );
      setRows([]);
    }
  };

  const handleImport = async () => {
    setError("");
    setSuccessMsg("");

    if (rows.length === 0) {
      setError("Veuillez d'abord sélectionner un fichier Excel ou CSV.");
      return;
    }

    try {
      setImporting(true);
      const res = await fetch("/api/talent/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ learners: rows }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Échec de l'importation.");
      }

      setSuccessMsg(
        `${json.importedCount} bénéficiaire(s) importé(s) avec succès dans la base.`
      );
      setRows([]);
      setFileName("");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de l'import."
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <OdcNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white p-6 border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="px-2.5 py-1 bg-[#FF7900] text-black text-xs font-bold">
              Gestion des Bénéficiaires ODC
            </span>
            <h1 className="text-2xl font-bold text-black mt-2">
              Importer des bénéficiaires (Excel / CSV)
            </h1>
            <p className="text-xs text-gray-600 mt-1">
              Importez la liste complète des bénéficiaires depuis votre fichier Excel ou CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-4 py-2.5 border border-black bg-white hover:bg-gray-100 text-xs font-bold text-black rounded-none transition"
            >
              Télécharger modèle Excel
            </button>
            <Link
              href="/formateur/tests"
              className="px-4 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] text-black text-xs font-bold rounded-none transition"
            >
              ← Retour aux tests
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 border border-gray-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Promotion / Lieu par défaut
              </label>
              <input
                type="text"
                value={defaultPromo}
                onChange={(e) => setDefaultPromo(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 text-xs font-semibold text-black rounded-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Fichier Excel (.xlsx, .xls) ou CSV
              </label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="w-full px-3 py-2 border border-gray-300 text-xs bg-white text-black rounded-none"
              />
            </div>
          </div>

          {fileName && (
            <p className="text-xs text-gray-700">
              Fichier chargé : <span className="font-bold text-black">{fileName}</span> ({rows.length} ligne(s) prête(s))
            </p>
          )}

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-300 text-xs font-bold text-red-800 rounded-none">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-4 bg-orange-50 border border-[#FF7900] text-xs font-bold text-black flex items-center justify-between gap-4 rounded-none">
              <span>{successMsg}</span>
              <Link
                href="/formateur/tests"
                className="px-4 py-2 bg-[#FF7900] hover:bg-[#e56d00] text-black font-bold rounded-none shrink-0"
              >
                Créer un test maintenant →
              </Link>
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="max-h-80 overflow-auto border border-gray-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-gray-100 border-b border-gray-200 text-black font-bold">
                    <tr>
                      <th className="p-3">Bénéficiaire</th>
                      <th className="p-3">E-mail</th>
                      <th className="p-3">Téléphone</th>
                      <th className="p-3">Catégorie</th>
                      <th className="p-3">Université &amp; Spécialité</th>
                      <th className="p-3">Lieu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {rows.map((r, idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-bold text-black">
                          {r.full_name}
                          {r.gender || r.age_range ? (
                            <span className="block text-[10px] text-gray-600 font-normal">
                              {[r.gender, r.age_range].filter(Boolean).join(" · ")}
                            </span>
                          ) : null}
                        </td>
                        <td className="p-3 text-gray-800">{r.email || "—"}</td>
                        <td className="p-3 text-gray-800">{r.phone || "—"}</td>
                        <td className="p-3 text-gray-800">
                          {r.socio_category || "—"}
                        </td>
                        <td className="p-3 text-gray-800">
                          {[r.university, r.specialty].filter(Boolean).join(" — ") ||
                            "—"}
                        </td>
                        <td className="p-3 text-gray-800">{r.location || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={handleImport}
                disabled={importing}
                className="px-6 py-3.5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-50 text-black text-sm font-bold rounded-none transition"
              >
                {importing
                  ? "Importation en cours..."
                  : "Ajouter le bénéficiaire / Importer la liste"}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}