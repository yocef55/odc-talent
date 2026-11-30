"use client";

interface VideoPitchPlayerProps {
  url?: string | null;
  talentName?: string;
}

function getEmbedConfig(url: string): { type: "iframe" | "video"; src: string } | null {
  try {
    const cleanUrl = url.trim();
    const parsed = new URL(cleanUrl);

    // YouTube (youtube.com/watch?v=..., youtube.com/shorts/..., youtu.be/...)
    if (parsed.hostname.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      if (v) return { type: "iframe", src: `https://www.youtube.com/embed/${v}` };

      if (parsed.pathname.startsWith("/shorts/")) {
        const id = parsed.pathname.split("/shorts/")[1]?.split("/")[0];
        if (id) return { type: "iframe", src: `https://www.youtube.com/embed/${id}` };
      }

      if (parsed.pathname.startsWith("/embed/")) {
        return { type: "iframe", src: cleanUrl };
      }
    }

    if (parsed.hostname === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      if (id) return { type: "iframe", src: `https://www.youtube.com/embed/${id}` };
    }

    // Loom (loom.com/share/ID -> loom.com/embed/ID)
    if (parsed.hostname.includes("loom.com")) {
      if (parsed.pathname.includes("/share/")) {
        const id = parsed.pathname.split("/share/")[1]?.split("/")[0];
        if (id) return { type: "iframe", src: `https://www.loom.com/embed/${id}` };
      }
      if (parsed.pathname.includes("/embed/")) {
        return { type: "iframe", src: cleanUrl };
      }
    }

    // Vimeo (vimeo.com/ID -> player.vimeo.com/video/ID)
    if (parsed.hostname.includes("vimeo.com")) {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) {
        return { type: "iframe", src: `https://player.vimeo.com/video/${id}` };
      }
    }

    // Google Drive (drive.google.com/file/d/ID/view -> .../preview)
    if (parsed.hostname.includes("drive.google.com") && parsed.pathname.includes("/file/d/")) {
      const id = parsed.pathname.split("/file/d/")[1]?.split("/")[0];
      if (id) return { type: "iframe", src: `https://drive.google.com/file/d/${id}/preview` };
    }

    // Fichier vidéo direct (.mp4, .webm, Supabase Storage, etc.)
    return { type: "video", src: cleanUrl };
  } catch {
    return null;
  }
}

export default function VideoPitchPlayer({ url, talentName }: VideoPitchPlayerProps) {
  if (!url || !url.trim()) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
        <p className="text-sm font-medium text-slate-700">Aucun pitch vidéo renseigné</p>
        <p className="mt-1 text-xs text-slate-500">
          Ajoutez un lien YouTube, Loom, Vimeo, Google Drive ou .mp4 pour afficher la vidéo.
        </p>
      </div>
    );
  }

  const embed = getEmbedConfig(url);

  if (!embed) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Impossible d&apos;intégrer ce lien vidéo.{" "}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline hover:text-red-900"
        >
          Ouvrir la vidéo dans un nouvel onglet
        </a>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-black shadow-sm">
      <div className="aspect-video w-full">
        {embed.type === "iframe" ? (
          <iframe
            src={embed.src}
            title={`Pitch vidéo - ${talentName ?? "Talent"}`}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <video
            src={embed.src}
            controls
            preload="metadata"
            className="h-full w-full object-contain"
          >
            Votre navigateur ne supporte pas la lecture vidéo HTML5.
          </video>
        )}
      </div>
    </div>
  );
}