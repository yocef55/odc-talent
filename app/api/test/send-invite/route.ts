import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

export const runtime = "nodejs";

interface Recipient {
  full_name?: string | null;
  email: string;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "RESEND_API_KEY n'est pas configurée." },
        { status: 500 }
      );
    }

    const resend = new Resend(apiKey);
    const body = await req.json();
    const {
      testTitle = "Test d'évaluation en ligne ODC",
      testUrl,
      recipients,
    }: {
      testTitle?: string;
      testUrl?: string;
      recipients: Recipient[];
    } = body;

    const baseLink =
      testUrl ||
      `${process.env.NEXT_PUBLIC_APP_URL || "https://odc-talent.vercel.app"}/formateur/test`;

    const validRecipients = Array.isArray(recipients)
      ? recipients
          .filter(
            (r) => typeof r?.email === "string" && r.email.trim().includes("@")
          )
          .map((r) => ({
            full_name: r.full_name?.trim() || "Candidat",
            email: r.email.trim().toLowerCase(),
          }))
      : [];

    if (validRecipients.length === 0) {
      return NextResponse.json(
        { success: false, error: "Aucun destinataire avec e-mail valide." },
        { status: 400 }
      );
    }

    const fromEmail =
      process.env.RESEND_FROM_EMAIL ||
      "Orange Digital Center <onboarding@resend.dev>";

    const results = await Promise.allSettled(
      validRecipients.map((recipient) => {
        const sep = baseLink.includes("?") ? "&" : "?";
        const personalLink = `${baseLink}${sep}email=${encodeURIComponent(
          recipient.email
        )}`;

        return resend.emails.send({
          from: fromEmail,
          to: recipient.email,
          subject: `Invitation au test : ${testTitle} — ODC`,
          html: `
            <div style="font-family: Arial, sans-serif; color: #111; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb;">
              <div style="background: #000; color: #fff; padding: 16px 24px; border-bottom: 4px solid #FF7900;">
                <strong style="font-size: 16px;">Orange Digital Center</strong>
              </div>
              <div style="padding: 24px; line-height: 1.6;">
                <p>Bonjour <strong>${recipient.full_name}</strong>,</p>
                <p>Vous êtes invité(e) à passer le test : <strong>${testTitle}</strong>.</p>
                <p style="margin: 24px 0;">
                  <a href="${personalLink}" style="background: #FF7900; color: #000; font-weight: bold; text-decoration: none; padding: 12px 20px; display: inline-block; border-radius: 4px;">
                    Accéder au test →
                  </a>
                </p>
                <p style="font-size: 12px; color: #555;">
                  Lien direct : <a href="${personalLink}" style="color: #FF7900;">${personalLink}</a>
                </p>
              </div>
            </div>
          `,
        });
      })
    );

    const details = results.map((r, i) => {
      const email = validRecipients[i].email;
      if (r.status === "fulfilled") {
        const resendErr = (r.value as { error?: { message?: string } | null })
          ?.error;
        if (resendErr) {
          return {
            email,
            ok: false,
            error: resendErr.message || "Erreur Resend",
          };
        }
        return { email, ok: true };
      }
      return {
        email,
        ok: false,
        error: r.reason instanceof Error ? r.reason.message : "Échec d'envoi",
      };
    });

    const sent = details.filter((d) => d.ok).length;
    const failed = details.length - sent;

    return NextResponse.json({ success: true, sent, failed, details });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Erreur serveur.",
      },
      { status: 500 }
    );
  }
}