'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import OdcNavbar from '@/components/OdcNavbar';
import VideoPitchPlayer from '@/components/VideoPitchPlayer';
import VideoPitchForm from '@/components/VideoPitchForm';

interface TalentRecord {
  id: string | number;
  full_name?: string;
  promo?: string;
  bio?: string;
  is_bilingual?: boolean;
  attendance_rate?: number | null;
  tech_score?: number | null;
  design_score?: number | null;
  pitch_score?: number | null;
  lang_score?: number | null;
  role_title?: string;
  track_label?: string;
  matricule?: string;
  languages_label?: string;
  tags?: string[];
  trainer_note?: string;
  pitch_text?: string;
  video_pitch_url?: string | null;
  badges?: { title: string; date: string }[];
  created_at?: string;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

function normalizeId(val: unknown): string {
  return String(val ?? '').trim().toLowerCase();
}

function clampScore(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === '') {
    return fallback;
  }
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return Math.max(0, Math.min(100, Math.round(num)));
}

function build360Profile(talent: TalentRecord, idStr: string) {
  const safeId = String(talent.id ?? idStr ?? 'odc');
  const seed = safeId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const attendance = clampScore(talent.attendance_rate, 90);
  const tech = clampScore(talent.tech_score, 80);
  const design = clampScore(talent.design_score, 75);
  const pitch = clampScore(talent.pitch_score, 78);
  const languages = clampScore(
    talent.lang_score,
    talent.is_bilingual ? 85 + (seed % 14) : 65 + (seed % 18)
  );

  const axes = [
    { label: 'Tech', value: tech },
    { label: 'Design', value: design },
    { label: 'Pitch', value: pitch },
    { label: 'Assiduité', value: attendance },
    { label: 'Langues', value: languages },
  ];

  const tags =
    Array.isArray(talent.tags) && talent.tags.length > 0
      ? talent.tags
      : talent.is_bilingual
      ? ['Top Tech Talent', 'Ambassadeur', 'Bilingue FR/EN']
      : ['Top Tech Talent', 'Ambassadeur'];

  const badges =
    Array.isArray(talent.badges) && talent.badges.length > 0
      ? talent.badges
      : [
          { title: 'Développement web', date: '04 nov. 2026' },
          { title: 'Méthodes agiles', date: '28 oct. 2026' },
          { title: 'Pitch & communication', date: '15 oct. 2026' },
        ];

  return {
    id: safeId,
    fullName: talent.full_name || 'Talent ODC',
    roleTitle: talent.role_title || 'Développeur / Talent numérique',
    trackLabel: talent.track_label || 'Parcours intensif',
    promo: talent.promo || 'Promotion 2026',
    matricule:
      talent.matricule || `ODC-2026-${safeId.slice(0, 4).toUpperCase()}`,
    languagesLabel:
      talent.languages_label || (talent.is_bilingual ? 'Français / Anglais' : 'Français'),
    bio:
      talent.bio ||
      'Reconversion vers les métiers du numérique au sein d’Orange Digital Center.',
    trainerNote:
      talent.trainer_note ||
      'Autonomie, esprit d’équipe et aisance de présentation observés par le formateur.',
    pitchText:
      talent.pitch_text ||
      `Bonjour, je suis ${talent.full_name || 'talent ODC'}, formé à Orange Digital Center sur des projets concrets orientés produit, collaboration agile et impact utilisateur.`,
    videoPitchUrl: talent.video_pitch_url ?? null,
    tags,
    axes,
    badges,
  };
}

function RadarPentagon({ axes }: { axes: { label: string; value: number }[] }) {
  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 82;
  const levels = [0.25, 0.5, 0.75, 1];

  const getPoint = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / axes.length;
    const r = maxRadius * ratio;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const dataPoints = axes.map((axis, idx) =>
    getPoint(idx, Math.max(0.08, axis.value / 100))
  );
  const polygonPoints = dataPoints
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="flex flex-col items-center justify-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-60 h-60 overflow-visible"
        role="img"
        aria-label="Graphique radar des compétences 360"
      >
        {levels.map((lvl) => {
          const pts = axes
            .map((_, idx) => {
              const p = getPoint(idx, lvl);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="1"
            />
          );
        })}

        {axes.map((axis, idx) => {
          const outer = getPoint(idx, 1);
          const labelPos = getPoint(idx, 1.24);
          return (
            <g key={axis.label}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#E5E7EB"
                strokeWidth="1"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-gray-600 text-[11px] font-medium"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(255, 121, 0, 0.22)"
          stroke="#111827"
          strokeWidth="2"
        />

        {dataPoints.map((p, idx) => (
          <circle
            key={axes[idx].label}
            cx={p.x}
            cy={p.y}
            r="3.5"
            fill="#FF7900"
          />
        ))}
      </svg>
    </div>
  );
}

function Talent360Content() {
  const params = useParams<{ id?: string }>();
  const router = useRouter();

  const resolvedId = useMemo(() => {
    if (params?.id && params.id !== 'undefined') {
      return decodeURIComponent(String(params.id)).trim();
    }
    if (typeof window !== 'undefined') {
      const parts = window.location.pathname.split('/').filter(Boolean);
      const talentIdx = parts.indexOf('talent');
      if (talentIdx !== -1 && parts[talentIdx + 1]) {
        return decodeURIComponent(parts[talentIdx + 1]).trim();
      }
    }
    return '';
  }, [params?.id]);

  const [talentsList, setTalentsList] = useState<TalentRecord[]>([]);
  const [talent, setTalent] = useState<TalentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'badges' | 'pitch'>('overview');
  const [pitchOpen, setPitchOpen] = useState(false);

  useEffect(() => {
    let active = true;

    const loadTalent = async () => {
      try {
        setLoading(true);
        setNotice('');

        let directTalent: TalentRecord | null = null;
        if (resolvedId) {
          const { data: singleRow, error: singleErr } = await supabase
            .from('talents')
            .select('*')
            .eq('id', resolvedId)
            .maybeSingle();

          if (!singleErr && singleRow) {
            directTalent = singleRow as TalentRecord;
          }
        }

        const { data: rowsData } = await supabase
          .from('talents')
          .select('*')
          .range(0, 4999);

        const list: TalentRecord[] = Array.isArray(rowsData)
          ? (rowsData as TalentRecord[])
          : [];

        if (!active) return;
        setTalentsList(list);

        const targetNorm = normalizeId(resolvedId);
        const foundInList = targetNorm
          ? list.find((item) => normalizeId(item?.id) === targetNorm)
          : undefined;

        const found = directTalent || foundInList;

        if (found) {
          setTalent(found);
        } else if (!targetNorm && list.length > 0) {
          setTalent(list[0]);
          setNotice(
            'Aucun identifiant précisé dans l’URL — affichage du premier profil disponible.'
          );
        } else {
          setTalent({
            id: resolvedId || 'odc-preview',
            full_name: 'Talent ODC',
            promo: 'Promotion 2026',
            bio: 'Profil 360° en cours de synchronisation.',
            tech_score: 80,
            design_score: 75,
            pitch_score: 78,
            attendance_rate: 90,
          });
          setNotice(
            `Identifiant "${resolvedId}" non trouvé dans la table talents (${list.length} profil(s) chargés) — affichage des valeurs par défaut.`
          );
        }
      } catch (err: any) {
        if (!active) return;
        setTalent({
          id: resolvedId || 'odc-preview',
          full_name: 'Talent ODC',
          promo: 'Promotion 2026',
          bio: 'Profil 360° en cours de synchronisation.',
          tech_score: 80,
          design_score: 75,
          pitch_score: 78,
          attendance_rate: 90,
        });
        setNotice(err?.message || 'Erreur lors du chargement du profil 360°.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadTalent();

    return () => {
      active = false;
    };
  }, [resolvedId]);

  const { prevTalent, nextTalent, currentIndex } = useMemo(() => {
    if (!talentsList.length || !resolvedId) {
      return { prevTalent: null, nextTalent: null, currentIndex: -1 };
    }
    const targetNorm = normalizeId(resolvedId);
    const idx = talentsList.findIndex((item) => normalizeId(item?.id) === targetNorm);
    if (idx === -1) {
      return { prevTalent: null, nextTalent: null, currentIndex: -1 };
    }
    return {
      prevTalent: idx > 0 ? talentsList[idx - 1] : null,
      nextTalent: idx < talentsList.length - 1 ? talentsList[idx + 1] : null,
      currentIndex: idx,
    };
  }, [talentsList, resolvedId]);

  const profile = useMemo(
    () => (talent ? build360Profile(talent, String(resolvedId)) : null),
    [talent, resolvedId]
  );

  const handlePitchSaved = (newUrl: string | null) => {
    setTalent((prev) => (prev ? { ...prev, video_pitch_url: newUrl } : prev));
  };

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <OdcNavbar forceActive="cartographie" />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => router.push('/search')}
            className="text-sm font-medium text-gray-800 hover:text-[#FF7900] transition inline-flex items-center gap-1.5"
          >
            <span>←</span>
            <span>Retour aux résultats</span>
          </button>

          {talentsList.length > 0 && currentIndex !== -1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-500 mr-2">
                Candidat {currentIndex + 1} / {talentsList.length}
              </span>

              <button
                type="button"
                disabled={!prevTalent}
                onClick={() =>
                  prevTalent &&
                  router.push(`/talent/${encodeURIComponent(String(prevTalent.id))}`)
                }
                className="px-3.5 py-2 border border-gray-300 bg-white text-xs font-bold text-gray-800 hover:border-[#FF7900] hover:text-[#FF7900] disabled:opacity-40 disabled:pointer-events-none transition"
              >
                ← Précédent
              </button>

              <button
                type="button"
                disabled={!nextTalent}
                onClick={() =>
                  nextTalent &&
                  router.push(`/talent/${encodeURIComponent(String(nextTalent.id))}`)
                }
                className="px-4 py-2 bg-[#FF7900] hover:bg-[#e56d00] text-white text-xs font-bold disabled:opacity-40 disabled:pointer-events-none transition"
              >
                Candidat suivant →
              </button>
            </div>
          )}
        </div>

        {notice && (
          <div className="mb-6 p-3.5 rounded-lg border border-orange-200 bg-orange-50 text-xs font-semibold text-gray-800">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-600 font-medium">
            Chargement du profil 360°...
          </div>
        ) : !profile ? (
          <div className="p-6 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-semibold">
            Impossible d&apos;afficher le profil.
          </div>
        ) : (
          <div className="space-y-8">
            <section className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                <div className="w-24 h-24 rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center text-3xl font-extrabold text-gray-800 flex-shrink-0 select-none">
                  {profile.fullName.charAt(0).toUpperCase()}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
                      {profile.fullName}
                    </h1>
                    <span className="px-2.5 py-0.5 text-xs font-bold bg-orange-50 text-[#FF7900] border border-orange-200 rounded">
                      Profil 360°
                    </span>
                  </div>

                  <p className="text-sm text-gray-600">
                    {profile.roleTitle} · {profile.trackLabel} · {profile.promo}
                  </p>
                  <p className="text-xs text-gray-500">
                    {profile.matricule} · {profile.languagesLabel}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {profile.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-3 py-1 bg-gray-100 text-gray-800 text-xs font-bold rounded-sm"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 self-start">
                <button
                  type="button"
                  onClick={() =>
                    window.location.assign(
                      `/evaluate?talentId=${encodeURIComponent(String(resolvedId))}`
                    )
                  }
                  className="px-4 py-2.5 bg-[#FF7900] hover:bg-[#e56d00] text-white text-sm font-bold transition"
                >
                  Modifier le profil
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPitchOpen((prev) => !prev);
                    setActiveTab('pitch');
                  }}
                  className="px-4 py-2.5 border border-gray-900 text-gray-900 text-sm font-bold hover:border-[#FF7900] hover:text-[#FF7900] transition"
                >
                  {pitchOpen ? 'Masquer son pitch' : 'Écouter son pitch'}
                </button>
              </div>
            </section>

            <div className="border-b border-gray-200 flex items-center gap-8 text-sm">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`pb-3 font-semibold border-b-2 transition ${
                  activeTab === 'overview'
                    ? 'border-[#FF7900] text-gray-900 font-bold'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                Vue d&apos;ensemble
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('badges')}
                className={`pb-3 font-semibold border-b-2 transition ${
                  activeTab === 'badges'
                    ? 'border-[#FF7900] text-gray-900 font-bold'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                Badges ({profile.badges.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('pitch')}
                className={`pb-3 font-semibold border-b-2 transition ${
                  activeTab === 'pitch'
                    ? 'border-[#FF7900] text-gray-900 font-bold'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                Pitch · option
              </button>
            </div>

            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-7 bg-white border border-gray-200 p-6">
                  <h2 className="text-xl font-extrabold text-gray-900">Compétences</h2>
                  <p className="text-xs text-gray-500 mt-1 mb-6">
                    Échelle sur 100 · Évaluation 360° · {profile.promo}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                    <RadarPentagon axes={profile.axes} />

                    <div className="space-y-4">
                      {profile.axes.map((axis) => (
                        <div
                          key={axis.label}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="text-gray-700 font-medium">{axis.label}</span>
                          <span className="font-extrabold text-gray-900 tabular-nums">
                            {axis.value}{' '}
                            <span className="font-semibold text-gray-500">/ 100</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <div className="lg:col-span-5 space-y-6">
                  <section className="bg-gray-100 p-6 space-y-3">
                    <h2 className="text-xl font-extrabold text-gray-900">
                      Parcours &amp; qualification
                    </h2>
                    <p className="text-sm font-medium text-gray-900">{profile.bio}</p>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      {profile.trainerNote}
                    </p>
                  </section>

                  <section className="bg-white border border-gray-200 p-6 space-y-4">
                    <h2 className="text-xl font-extrabold text-gray-900">Badges ODC</h2>
                    <div className="divide-y divide-gray-100">
                      {profile.badges.map((badge) => (
                        <div
                          key={badge.title}
                          className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                        >
                          <span className="text-sm font-bold text-gray-900">
                            {badge.title}
                          </span>
                          <span className="text-xs text-gray-500 whitespace-nowrap">
                            {badge.date} →
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {activeTab === 'badges' && (
              <section className="bg-white border border-gray-200 p-6 space-y-4">
                <h2 className="text-xl font-extrabold text-gray-900">
                  Badges ODC ({profile.badges.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {profile.badges.map((badge) => (
                    <div
                      key={badge.title}
                      className="p-4 border border-gray-200 bg-gray-50 flex flex-col justify-between gap-2"
                    >
                      <span className="text-sm font-extrabold text-gray-900">
                        {badge.title}
                      </span>
                      <span className="text-xs text-gray-500">Validé le {badge.date}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeTab === 'pitch' && (
              <section className="bg-white border border-gray-200 p-6 space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-xl font-extrabold text-gray-900">Pitch de présentation</h2>
                  <span className="text-xs font-bold text-[#FF7900]">Profil 360°</span>
                </div>

                <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 p-4 border border-gray-200">
                  {profile.pitchText}
                </p>

                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-gray-900">Pitch Vidéo</h3>
                    {profile.videoPitchUrl && (
                      <a
                        href={profile.videoPitchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#FF7900] hover:underline"
                      >
                        Ouvrir le lien ↗
                      </a>
                    )}
                  </div>

                  <VideoPitchPlayer
                    url={profile.videoPitchUrl}
                    talentName={profile.fullName}
                  />

                  <VideoPitchForm
                    talentId={profile.id}
                    initialUrl={profile.videoPitchUrl}
                    onSaved={handlePitchSaved}
                  />
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function TalentProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <p className="text-sm text-gray-600 font-medium">Chargement du profil 360°...</p>
        </div>
      }
    >
      <Talent360Content />
    </Suspense>
  );
}