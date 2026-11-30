'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

const DEFAULT_PITCH_URL = 'https://www.youtube.com/watch?v=VS2Ew8280d4';

interface AddTalentFormProps {
  onSuccessRedirect?: boolean;
}

export default function AddTalentForm({
  onSuccessRedirect = true,
}: AddTalentFormProps) {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [roleTitle, setRoleTitle] = useState('Développeur Full-Stack');
  const [promo, setPromo] = useState('Promotion 2026');
  const [trackLabel, setTrackLabel] = useState('Parcours intensif');
  const [isBilingual, setIsBilingual] = useState(false);
  const [bio, setBio] = useState('');
  const [pitchText, setPitchText] = useState('');
  const [videoPitchUrl, setVideoPitchUrl] = useState(DEFAULT_PITCH_URL);

  const [techScore, setTechScore] = useState('80');
  const [designScore, setDesignScore] = useState('75');
  const [pitchScore, setPitchScore] = useState('78');
  const [attendanceRate, setAttendanceRate] = useState('92');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!fullName.trim()) {
      setErrorMsg('Veuillez renseigner le nom complet du talent.');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/talent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          role_title: roleTitle.trim(),
          promo: promo.trim(),
          track_label: trackLabel.trim(),
          is_bilingual: isBilingual,
          bio: bio.trim(),
          pitch_text: pitchText.trim(),
          video_pitch_url: videoPitchUrl.trim() || DEFAULT_PITCH_URL,
          tech_score: Number(techScore),
          design_score: Number(designScore),
          pitch_score: Number(pitchScore),
          attendance_rate: Number(attendanceRate),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Impossible d'ajouter le talent.");
      }

      setSuccessMsg(`Talent "${fullName.trim()}" ajouté avec succès.`);

      if (onSuccessRedirect && data?.id) {
        router.push(`/talent/${encodeURIComponent(String(data.id))}`);
        router.refresh();
      } else {
        setFullName('');
        setBio('');
        setPitchText('');
        router.refresh();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur inconnue';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-gray-200 p-6 space-y-6"
    >
      <div className="border-b border-gray-100 pb-4">
        <h2 className="text-xl font-extrabold text-gray-900">
          Ajouter un nouveau talent
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          Création du profil 360° dans la base ODC avec pitch vidéo par défaut.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 border border-red-200 bg-red-50 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Nom complet *
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ex. : Salma Benjelloun"
            className="w-full border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Intitulé du poste / rôle
          </label>
          <input
            type="text"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="Ex. : Développeur Full-Stack"
            className="w-full border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Promotion
          </label>
          <input
            type="text"
            value={promo}
            onChange={(e) => setPromo(e.target.value)}
            placeholder="Ex. : Promotion 2026"
            className="w-full border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Parcours
          </label>
          <input
            type="text"
            value={trackLabel}
            onChange={(e) => setTrackLabel(e.target.value)}
            placeholder="Ex. : Parcours intensif"
            className="w-full border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Score Tech (/100)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            value={techScore}
            onChange={(e) => setTechScore(e.target.value)}
            className="w-full border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Score Design (/100)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            value={designScore}
            onChange={(e) => setDesignScore(e.target.value)}
            className="w-full border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Score Pitch (/100)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            value={pitchScore}
            onChange={(e) => setPitchScore(e.target.value)}
            className="w-full border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-800 mb-1.5">
            Assiduité (%)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            value={attendanceRate}
            onChange={(e) => setAttendanceRate(e.target.value)}
            className="w-full border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-gray-800 mb-1.5">
          URL du pitch vidéo (YouTube, Loom, Vimeo ou MP4)
        </label>
        <input
          type="url"
          value={videoPitchUrl}
          onChange={(e) => setVideoPitchUrl(e.target.value)}
          placeholder={DEFAULT_PITCH_URL}
          className="w-full border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-gray-800 mb-1.5">
          Biographie / Parcours
        </label>
        <textarea
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Résumé du parcours, stack technique et projets réalisés..."
          className="w-full border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-gray-800 mb-1.5">
          Pitch écrit (optionnel)
        </label>
        <textarea
          rows={3}
          value={pitchText}
          onChange={(e) => setPitchText(e.target.value)}
          placeholder="Présentation courte du candidat..."
          className="w-full border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#FF7900] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-800 cursor-pointer">
          <input
            type="checkbox"
            checked={isBilingual}
            onChange={(e) => setIsBilingual(e.target.checked)}
            className="h-4 w-4 accent-[#FF7900]"
          />
          <span>Bilingue FR / EN</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] text-white text-sm font-bold transition disabled:opacity-50"
        >
          {submitting ? 'Ajout en cours...' : '+ Ajouter le talent'}
        </button>
      </div>
    </form>
  );
}