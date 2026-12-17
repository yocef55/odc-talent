"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

interface VideoPitchFormProps {
  talentId: string;
  initialUrl?: string | null;
  onSaved?: (newUrl: string | null) => void;
}

export default function VideoPitchForm({
  talentId,
  initialUrl,
  onSaved,
}: VideoPitchFormProps) {
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl ?? "");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    try {
      const normalizedUrl = url.trim() === "" ? null : url.trim();

      const res = await fetch("/api/talent/pitch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          talent_id: talentId,
          video_pitch_url: normalizedUrl,
        }),
      });

      const rawText = await res.text();
      let data: { success?: boolean; error?: string; video_pitch_url?: string | null } = {};

      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error(
            `Réponse non-JSON du serveur (HTTP ${res.status}) : ${rawText.slice(0, 150)}`
          );
        }
      }

      if (!res.ok || data.success === false) {
        throw new Error(
          data.error ||
            `Erreur lors de l'enregistrement du pitch vidéo (HTTP ${res.status})`
        );
      }

      const savedUrl = data.video_pitch_url ?? normalizedUrl;
      setStatus({ type: "success", text: "Pitch vidéo mis à jour." });
      onSaved?.(savedUrl);
      router.refresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erreur inconnue";
      setStatus({ type: "error", text: message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center"
    >
      <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://www.youtube.com/watch?v=... ou https://www.loom.com/share/..."
        className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
      />
      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-orange-700 disabled:opacity-50"
      >
        {loading ? "Enregistrement..." : "Enregistrer le pitch"}
      </button>

      {status && (
        <p
          className={`text-xs font-medium ${
            status.type === "success" ? "text-emerald-600" : "text-red-600"
          }`}
        >
          {status.text}
        </p>
      )}
    </form>
  );
}