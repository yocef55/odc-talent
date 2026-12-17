'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';

interface ParsedTalent {
  full_name: string;
  email: string;
  phone: string;
  promo: string;
  city: string;
  bio: string;
  is_bilingual: boolean | string;
  tags: string;
  video_url: string;
}

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function getColumnValue(row: Record<string, unknown>, keys: string[]): string {
  const entries = Object.entries(row);
  for (const target of keys) {
    const found = entries.find(
      ([k]) => k.trim().toLowerCase() === target.trim().toLowerCase()
    );
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return '';
}

export default function ExcelImportModal({
  isOpen,
  onClose,
  onSuccess,
}: ExcelImportModalProps) {
  const [parsedRows, setParsedRows] = useState<ParsedTalent[]>([]);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        'Nom complet': 'Salma Tazi',
        Email: 'salma.tazi@example.com',
        Téléphone: '0612345678',
        Promotion: 'Coding School 2026',
        Ville: 'Casablanca',
        Profil: 'Développeuse Full-Stack Java & React',
        Bilingue: 'Oui',
        Compétences: 'Java, Spring Boot, React, PostgreSQL',
        'Pitch vidéo': 'https://www.youtube.com/watch?v=VS2Ew8280d4',
      },
      {
        'Nom complet': 'Yassine El Amrani',
        Email: 'yassine.elamrani@example.com',
        Téléphone: '0698765432',
        Promotion: 'Data & IA 2026',
        Ville: 'Marrakech',
        Profil: 'Data Analyst & Machine Learning Python',
        Bilingue: 'Non',
        Compétences: 'Python, Pandas, SQL, Power BI',
        'Pitch vidéo': '',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Talents_ODC');
    XLSX.writeFile(workbook, 'modele_import_talents_odc.xlsx');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setSuccessMsg('');
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', raw: false });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
        raw: false,
      });

      const mapped: ParsedTalent[] = rawJson
        .map((row) => ({
          full_name: getColumnValue(row, [
            'full_name',
            'nom complet',
            'nom_complet',
            'nom',
            'talent',
          ]),
          email: getColumnValue(row, [
            'email',
            'e-mail',
            'courriel',
            'mail',
            'adresse email',
          ]).toLowerCase(),
          phone: getColumnValue(row, [
            'phone',
            'telephone',
            'téléphone',
            'tel',
            'tél',
            'numero',
            'numéro',
            'gsm',
            'mobile',
          ]),
          promo:
            getColumnValue(row, ['promo', 'promotion', 'cohorte']) || 'Promotion 2026',
          city: getColumnValue(row, ['city', 'ville', 'location', 'lieu']),
          bio: getColumnValue(row, ['bio', 'profil', 'description', 'resume']),
          is_bilingual: getColumnValue(row, ['is_bilingual', 'bilingue', 'fr/en']),
          tags: getColumnValue(row, ['tags', 'competences', 'compétences', 'skills']),
          video_url: getColumnValue(row, [
            'video_url',
            'pitch video',
            'pitch vidéo',
            'youtube',
          ]),
        }))
        .filter(
          (r) =>
            r.full_name.length > 0 ||
            r.email.length > 0 ||
            r.phone.length > 0
        );

      if (mapped.length === 0) {
        setParsedRows([]);
        setError(
          'Aucun bénéficiaire détecté. Vérifiez que votre fichier contient au moins "Nom complet", "Email" ou "Téléphone".'
        );
        return;
      }

      setParsedRows(mapped);
    } catch {
      setParsedRows([]);
      setError(
        'Impossible de lire ce fichier Excel. Utilisez un format .xlsx, .xls ou .csv.'
      );
    }
  };

  const handleImportSubmit = async () => {
    if (parsedRows.length === 0) return;

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');

      const res = await fetch('/api/talent/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ talents: parsedRows }),
      });

      const rawText = await res.text();
      let json: { success?: boolean; error?: string; insertedCount?: number } = {};

      try {
        json = JSON.parse(rawText);
      } catch {
        const snippet = rawText.replace(/\s+/g, ' ').slice(0, 180);
        throw new Error(
          `HTTP ${res.status} sur /api/talent/import (réponse HTML). Extrait : ${snippet}`
        );
      }

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Échec de l'importation.");
      }

      setSuccessMsg(
        `${json.insertedCount ?? parsedRows.length} bénéficiaire(s) importé(s) avec succès.`
      );
      setParsedRows([]);
      setFileName('');
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'import.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-5 shadow-xl border border-gray-200">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-gray-900">
              Importer des bénéficiaires via Excel
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Chargez un fichier .xlsx, .xls ou .csv incluant Nom complet, Email et Téléphone.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-bold text-gray-500 hover:text-gray-900 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Téléchargement du modèle */}
        <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-gray-800">
            <span className="font-bold">Besoin d&apos;un modèle conforme ?</span> Téléchargez le
            fichier exemple avec Email, Téléphone et Promotion.
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="px-3.5 py-2 rounded-lg bg-white border border-[#FF7900] text-[#FF7900] hover:bg-[#FF7900] hover:text-white text-xs font-bold transition shrink-0 cursor-pointer"
          >
            Télécharger le modèle .xlsx
          </button>
        </div>

        {/* Sélecteur de fichier */}
        <label className="block border-2 border-dashed border-gray-300 hover:border-[#FF7900] rounded-xl p-6 text-center cursor-pointer transition">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <p className="text-sm font-bold text-gray-900">
            {fileName
              ? `Fichier sélectionné : ${fileName}`
              : 'Cliquez pour choisir un fichier Excel'}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Colonnes reconnues : Nom complet, Email, Téléphone, Promotion, Ville, Profil, Bilingue, Compétences, Pitch vidéo
          </p>
        </label>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 break-words">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-xs font-semibold text-green-700">
            {successMsg}
          </div>
        )}

        {/* Aperçu avant import */}
        {parsedRows.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-gray-700">
              Aperçu ({parsedRows.length} bénéficiaire(s) prêt(s) à être importé(s)) :
            </p>
            <div className="max-h-52 overflow-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-3 py-2">Nom complet</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Téléphone</th>
                    <th className="px-3 py-2">Promotion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {parsedRows.slice(0, 8).map((r, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-semibold text-gray-900">
                        {r.full_name || '—'}
                      </td>
                      <td className="px-3 py-2 text-gray-700">{r.email || '—'}</td>
                      <td className="px-3 py-2 text-gray-700">{r.phone || '—'}</td>
                      <td className="px-3 py-2 text-gray-600">{r.promo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Boutons d'action */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-bold text-gray-700 hover:border-gray-900 transition cursor-pointer"
          >
            Fermer
          </button>
          <button
            type="button"
            disabled={parsedRows.length === 0 || loading}
            onClick={handleImportSubmit}
            className="px-5 py-2 rounded-lg bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
          >
            {loading
              ? 'Importation...'
              : `Importer ${parsedRows.length || ''} bénéficiaire(s)`}
          </button>
        </div>
      </div>
    </div>
  );
}