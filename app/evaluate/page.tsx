'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import OdcNavbar from '@/components/OdcNavbar';

const DEFAULT_PITCH_URL = 'https://www.youtube.com/watch?v=VS2Ew8280d4';

interface TalentOption {
  id: string;
  full_name?: string;
  promo?: string;
  bio?: string;
  is_bilingual?: boolean;
  attendance_rate?: number | null;
  tech_score?: number | null;
  design_score?: number | null;
  pitch_score?: number | null;
  tags?: string[];
  video_pitch_url?: string | null;
}

const AVAILABLE_BADGES = [
  'Top Tech Talent',
  'Ambassadeur',
  'Bilingue FR/EN',
  'Développement web',
  'Méthodes agiles',
  'Pitch & communication',
];

function EvaluateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryTalentId = searchParams.get('talentId') || '';
  const queryMode = searchParams.get('mode');

  const [mode, setMode] = useState<'edit' | 'create'>(
    queryMode === 'create' ? 'create' : 'edit'
  );

  useEffect(() => {
    if (queryMode === 'create') {
      setMode('create');
    } else if (queryMode === 'edit') {
      setMode('edit');
    }
  }, [queryMode]);

  const [talents, setTalents] = useState<TalentOption[]>([]);
  const [selectedId, setSelectedId] = useState<string>(queryTalentId);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // État édition / évaluation
  const [bio, setBio] = useState<string>('');
  const [attendanceRate, setAttendanceRate] = useState<number>(90);
  const [isBilingual, setIsBilingual] = useState<boolean>(true);
  const [scoreTech, setScoreTech] = useState<number>(80);
  const [scoreSoftSkills, setScoreSoftSkills] = useState<number>(75);
  const [scorePitch, setScorePitch] = useState<number>(78);
  const [selectedBadges, setSelectedBadges] = useState<string[]>([]);

  // État création d'un nouveau talent
  const [newFullName, setNewFullName] = useState<string>('');
  const [newPromo, setNewPromo] = useState<string>('Promotion 2026');
  const [newBio, setNewBio] = useState<string>('');
  const [newAttendanceRate, setNewAttendanceRate] = useState<number>(90);
  const [newIsBilingual, setNewIsBilingual] = useState<boolean>(true);
  const [newScoreTech, setNewScoreTech] = useState<number>(80);
  const [newScoreSoftSkills, setNewScoreSoftSkills] = useState<number>(75);
  const [newScorePitch, setNewScorePitch] = useState<number>(78);
  const [newVideoPitchUrl, setNewVideoPitchUrl] = useState<string>(DEFAULT_PITCH_URL);
  const [newSelectedBadges, setNewSelectedBadges] = useState<string[]>([]);

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const applyTalentToForm = (t: TalentOption) => {
    setSelectedId(String(t.id));
    setBio(t.bio || '');
    setAttendanceRate(
      typeof t.attendance_rate === 'number' && Number.isFinite(t.attendance_rate)
        ? t.attendance_rate
        : 90
    );
    setIsBilingual(Boolean(t.is_bilingual));
    setScoreTech(
      typeof t.tech_score === 'number' && Number.isFinite(t.tech_score)
        ? t.tech_score
        : 80
    );
    setScoreSoftSkills(
      typeof t.design_score === 'number' && Number.isFinite(t.design_score)
        ? t.design_score
        : 75
    );
    setScorePitch(
      typeof t.pitch_score === 'number' && Number.isFinite(t.pitch_score)
        ? t.pitch_score
        : 78
    );
    setSelectedBadges(Array.isArray(t.tags) ? t.tags : []);
  };

  useEffect(() => {
    let active = true;

    const loadTalents = async () => {
      try {
        setLoadingList(true);
        setErrorMessage('');

        const res = await fetch(`/api/evaluate?t=${Date.now()}`, {
          cache: 'no-store',
        });
        const json = await res.json();

        if (!active) return;

        if (!res.ok || !json?.success) {
          setErrorMessage(json?.error || 'Impossible de charger la liste des talents.');
          return;
        }

        const list: TalentOption[] = Array.isArray(json.talents) ? json.talents : [];
        setTalents(list);

        if (list.length > 0) {
          const target =
            list.find((item) => String(item.id) === String(queryTalentId)) ||
            list.find((item) => String(item.id) === String(selectedId)) ||
            list[0];
          applyTalentToForm(target);
        }
      } catch (err: any) {
        if (!active) return;
        setErrorMessage(err?.message || 'Erreur réseau lors du chargement.');
      } finally {
        if (active) setLoadingList(false);
      }
    };

    loadTalents();

    return () => {
      active = false;
    };
  }, [queryTalentId]);

  const handleSelectTalent = (id: string) => {
    setStatusMessage('');
    setErrorMessage('');
    const found = talents.find((t) => String(t.id) === String(id));
    if (found) {
      applyTalentToForm(found);
    } else {
      setSelectedId(id);
    }
  };

  const toggleBadge = (badge: string) => {
    setSelectedBadges((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]
    );
  };

  const toggleNewBadge = (badge: string) => {
    setNewSelectedBadges((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]
    );
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');

    if (!selectedId) {
      setErrorMessage('Veuillez sélectionner un talent.');
      return;
    }

    const cleanTech = Number.isFinite(Number(scoreTech)) ? Math.round(Number(scoreTech)) : 0;
    const cleanSoftOrDesign = Number.isFinite(Number(scoreSoftSkills))
      ? Math.round(Number(scoreSoftSkills))
      : 0;
    const cleanPitch = Number.isFinite(Number(scorePitch)) ? Math.round(Number(scorePitch)) : 0;
    const cleanAttendance = Number.isFinite(Number(attendanceRate))
      ? Math.round(Number(attendanceRate))
      : 0;

    try {
      setSubmitting(true);

      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          talent_id: selectedId,
          bio,
          score_tech: cleanTech,
          score_design: cleanSoftOrDesign,
          score_soft_skills: cleanSoftOrDesign,
          score_pitch: cleanPitch,
          attendance_rate: cleanAttendance,
          is_bilingual: Boolean(isBilingual),
          badges: selectedBadges,
        }),
      });

      const json = await res.json();

      if (!res.ok || !json?.success) {
        setErrorMessage(json?.error || "Erreur lors de l'enregistrement.");
        return;
      }

      const saved = json.savedScores;
      const syncedTech =
        typeof saved?.score_tech === 'number' ? saved.score_tech : cleanTech;
      const syncedSoft =
        typeof saved?.score_soft_skills === 'number'
          ? saved.score_soft_skills
          : typeof saved?.score_design === 'number'
          ? saved.score_design
          : cleanSoftOrDesign;
      const syncedPitch =
        typeof saved?.score_pitch === 'number' ? saved.score_pitch : cleanPitch;

      setScoreTech(syncedTech);
      setScoreSoftSkills(syncedSoft);
      setScorePitch(syncedPitch);

      setTalents((prev) =>
        prev.map((t) =>
          String(t.id) === String(selectedId)
            ? {
                ...t,
                bio,
                attendance_rate: cleanAttendance,
                is_bilingual: Boolean(isBilingual),
                tech_score: syncedTech,
                design_score: syncedSoft,
                pitch_score: syncedPitch,
                tags: selectedBadges,
              }
            : t
        )
      );

      setStatusMessage(
        `Évaluation enregistrée en base (Tech: ${syncedTech}, Design/Soft: ${syncedSoft}, Pitch: ${syncedPitch}).`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || "Erreur réseau lors de l'enregistrement.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');

    const trimmedName = newFullName.trim();
    if (!trimmedName) {
      setErrorMessage('Veuillez saisir le nom complet du nouveau talent.');
      return;
    }

    const cleanTech = Number.isFinite(Number(newScoreTech))
      ? Math.round(Number(newScoreTech))
      : 80;
    const cleanSoftOrDesign = Number.isFinite(Number(newScoreSoftSkills))
      ? Math.round(Number(newScoreSoftSkills))
      : 75;
    const cleanPitch = Number.isFinite(Number(newScorePitch))
      ? Math.round(Number(newScorePitch))
      : 78;
    const cleanAttendance = Number.isFinite(Number(newAttendanceRate))
      ? Math.round(Number(newAttendanceRate))
      : 90;
    const finalPitchUrl = newVideoPitchUrl.trim() || DEFAULT_PITCH_URL;

    try {
      setSubmitting(true);

      const res = await fetch('/api/talent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: trimmedName,
          promo: newPromo.trim() || 'Promotion 2026',
          bio: newBio.trim(),
          attendance_rate: cleanAttendance,
          is_bilingual: Boolean(newIsBilingual),
          tech_score: cleanTech,
          design_score: cleanSoftOrDesign,
          pitch_score: cleanPitch,
          video_pitch_url: finalPitchUrl,
          tags: newSelectedBadges,
        }),
      });

      const rawText = await res.text();
      let json: any = null;
      try {
        json = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(
          `Réponse inattendue du serveur (HTTP ${res.status}). Vérifiez la route /api/talent.`
        );
      }

      if (!res.ok || !json?.success) {
        setErrorMessage(json?.error || "Erreur lors de l'ajout du talent.");
        return;
      }

      const created: TalentOption = json.talent || {
        id: String(json.id),
        full_name: trimmedName,
        promo: newPromo.trim() || 'Promotion 2026',
        bio: newBio.trim(),
        attendance_rate: cleanAttendance,
        is_bilingual: Boolean(newIsBilingual),
        tech_score: cleanTech,
        design_score: cleanSoftOrDesign,
        pitch_score: cleanPitch,
        video_pitch_url: finalPitchUrl,
        tags: newSelectedBadges,
      };

      setTalents((prev) => [created, ...prev]);
      setNewFullName('');
      setNewBio('');
      setNewSelectedBadges([]);
      setNewVideoPitchUrl(DEFAULT_PITCH_URL);

      if (created?.id) {
        router.push(`/talent/${encodeURIComponent(String(created.id))}`);
        router.refresh();
      } else {
        setStatusMessage(`Talent "${trimmedName}" ajouté avec succès.`);
        setMode('edit');
        applyTalentToForm(created);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Erreur réseau lors de l'ajout du talent.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <OdcNavbar forceActive="evaluate" />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">
              {mode === 'create'
                ? 'Ajouter un nouveau talent'
                : 'Évaluation & modification du profil'}
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              {mode === 'create'
                ? 'Création d’un profil 360° dans la base ODC avec pitch vidéo'
                : 'Mise à jour des scores, de la biographie et des badges'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {mode === 'edit' && selectedId && (
              <button
                type="button"
                onClick={() =>
                  window.location.assign(`/talent/${encodeURIComponent(String(selectedId))}`)
                }
                className="px-3.5 py-2 text-xs font-bold border border-gray-900 text-gray-900 hover:border-[#FF7900] hover:text-[#FF7900] transition"
              >
                Voir le Profil 360° →
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push('/search')}
              className="px-3.5 py-2 text-xs font-bold bg-gray-100 text-gray-800 hover:bg-gray-200 transition"
            >
              Recherche
            </button>
          </div>
        </div>

        {/* Sélecteur de mode : Modifier un talent / + Ajouter un talent */}
        <div className="mb-6 flex items-center gap-2 border-b border-gray-200 pb-3">
          <button
            type="button"
            onClick={() => {
              setMode('edit');
              setErrorMessage('');
              setStatusMessage('');
            }}
            className={`px-4 py-2 text-xs font-bold transition ${
              mode === 'edit'
                ? 'bg-gray-900 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Évaluer un talent existant
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('create');
              setErrorMessage('');
              setStatusMessage('');
            }}
            className={`px-4 py-2 text-xs font-bold transition ${
              mode === 'create'
                ? 'bg-[#FF7900] text-white'
                : 'bg-orange-50 text-[#FF7900] border border-orange-200 hover:bg-orange-100'
            }`}
          >
            + Ajouter un talent
          </button>
        </div>

        {errorMessage && (
          <div className="mb-5 p-4 rounded border border-red-200 bg-red-50 text-sm font-semibold text-red-700">
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div className="mb-5 p-4 rounded border border-green-200 bg-green-50 text-sm font-semibold text-green-800">
            {statusMessage}
          </div>
        )}

        {loadingList && mode === 'edit' ? (
          <div className="py-12 text-center text-sm text-gray-600">
            Chargement des talents...
          </div>
        ) : mode === 'create' ? (
          <form
            onSubmit={handleCreateSubmit}
            className="space-y-6 bg-white border border-gray-200 p-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Nom complet *
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Ex. : Youssef El Alami"
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Promotion
                </label>
                <input
                  type="text"
                  value={newPromo}
                  onChange={(e) => setNewPromo(e.target.value)}
                  placeholder="Promotion 2026"
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Score Tech (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newScoreTech}
                  onChange={(e) => setNewScoreTech(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Score Design / Soft Skills (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newScoreSoftSkills}
                  onChange={(e) => setNewScoreSoftSkills(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Score Pitch (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newScorePitch}
                  onChange={(e) => setNewScorePitch(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Assiduité (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newAttendanceRate}
                  onChange={(e) => setNewAttendanceRate(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>

              <div className="pt-5">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsBilingual}
                    onChange={(e) => setNewIsBilingual(e.target.checked)}
                    className="rounded border-gray-300 text-[#FF7900] focus:ring-[#FF7900]"
                  />
                  <span>Profil bilingue</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Lien du Pitch Vidéo
              </label>
              <input
                type="url"
                value={newVideoPitchUrl}
                onChange={(e) => setNewVideoPitchUrl(e.target.value)}
                placeholder={DEFAULT_PITCH_URL}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Biographie / Parcours
              </label>
              <textarea
                rows={4}
                value={newBio}
                onChange={(e) => setNewBio(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                placeholder="Décrivez le parcours et les points forts du talent..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-2">
                Badges
              </label>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_BADGES.map((badge) => {
                  const active = newSelectedBadges.includes(badge);
                  return (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => toggleNewBadge(badge)}
                      className={`px-3 py-1.5 text-xs font-bold rounded border transition ${
                        active
                          ? 'bg-[#FF7900] text-white border-[#FF7900]'
                          : 'bg-gray-50 text-gray-700 border-gray-300 hover:border-gray-500'
                      }`}
                    >
                      {badge}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-60 text-white text-sm font-bold transition"
              >
                {submitting ? 'Création...' : '+ Créer le talent'}
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={handleEditSubmit}
            className="space-y-6 bg-white border border-gray-200 p-6"
          >
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                Talent sélectionné
              </label>
              <select
                value={selectedId}
                onChange={(e) => handleSelectTalent(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#FF7900]"
              >
                {talents.map((t) => (
                  <option key={String(t.id)} value={String(t.id)}>
                    {t.full_name || 'Talent'} {t.promo ? `(${t.promo})` : ''} — #
                    {String(t.id).slice(0, 8)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Score Tech (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={scoreTech}
                  onChange={(e) => setScoreTech(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Score Design / Soft Skills (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={scoreSoftSkills}
                  onChange={(e) => setScoreSoftSkills(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Score Pitch (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={scorePitch}
                  onChange={(e) => setScorePitch(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Assiduité (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={attendanceRate}
                  onChange={(e) => setAttendanceRate(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                />
              </div>

              <div className="pt-5">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isBilingual}
                    onChange={(e) => setIsBilingual(e.target.checked)}
                    className="rounded border-gray-300 text-[#FF7900] focus:ring-[#FF7900]"
                  />
                  <span>Profil bilingue</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Biographie / Parcours
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#FF7900]"
                placeholder="Décrivez le parcours et les points forts du talent..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-2">
                Badges
              </label>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_BADGES.map((badge) => {
                  const active = selectedBadges.includes(badge);
                  return (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => toggleBadge(badge)}
                      className={`px-3 py-1.5 text-xs font-bold rounded border transition ${
                        active
                          ? 'bg-[#FF7900] text-white border-[#FF7900]'
                          : 'bg-gray-50 text-gray-700 border-gray-300 hover:border-gray-500'
                      }`}
                    >
                      {badge}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] disabled:opacity-60 text-white text-sm font-bold transition"
              >
                {submitting ? 'Enregistrement...' : 'Enregistrer les modifications'}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

export default function EvaluatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <p className="text-sm text-gray-600 font-medium">
            Chargement de l&apos;évaluation...
          </p>
        </div>
      }
    >
      <EvaluateContent />
    </Suspense>
  );
}