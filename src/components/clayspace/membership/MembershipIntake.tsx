"use client";
import dynamic from "next/dynamic";
import type { IntakeAdapter, MembershipApplicationPayload } from "./ClaySpaceMembershipIntake";
import { createHttpAdapter, QUESTIONS } from "./ClaySpaceMembershipIntake";
import { membershipIntake } from "@/lib/integrations";
import { submitForm } from "@/lib/integrations/submitForm";

/* The membership application — one question per screen, Typeform-style.

   Client-only: the intake restores a saved draft from localStorage on its
   first render, which would never match static HTML, so it isn't prerendered.

   Where answers go:
     - NEXT_PUBLIC_MEMBERSHIP_SUBMIT_URL set → the intake's own HTTP adapter
       (JSON, idempotency key, field errors; uploads/drafts/checks if their
       URLs are set too). That backend is not part of this static site.
     - otherwise → the shared form endpoint, else a pre-filled email. Work
       samples can't ride along in either; the applicant is asked to attach
       them to the email. */

const Intake = dynamic(() => import("./ClaySpaceMembershipIntake"), {
    ssr: false,
    loading: () => <div style={{ minHeight: "100dvh", background: "var(--cs-cream)" }} />,
});

const show = (v: unknown): string => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? x : (x as { name?: string }).name ?? "")).filter(Boolean).join(", ");
    if (typeof v === "object") return Object.entries(v as Record<string, string>).map(([k, x]) => `${k}: ${x}`).join("; ");
    return String(v);
};

/** Answers keyed by their question's wording, for an inbox rather than a database. */
function flatten(p: MembershipApplicationPayload): Record<string, string> {
    const out: Record<string, string> = {};
    for (const q of QUESTIONS) {
        if (q.kind === "statement" || q.kind === "ending") continue;
        const v = show(p.answers[q.id]);
        if (!v) continue;
        const title = typeof q.title === "function" ? q.title(p.answers) : q.title;
        out[title.replace(/\s+/g, " ").trim()] = q.kind === "file" ? `${v} (attaching to this email)` : v;
    }
    out["Requested tier"] = p.review.requestedTier;
    out["Eligible"] = p.review.eligible ? "yes" : "no";
    if (p.review.flags.length) out["Flags"] = p.review.flags.join(", ");
    if (p.meta.suspectedBot) out["Suspected bot"] = "yes";
    return out;
}

const adapter: IntakeAdapter | undefined = membershipIntake.submitUrl
    ? createHttpAdapter({
          submitUrl: membershipIntake.submitUrl,
          uploadUrl: membershipIntake.uploadUrl,
          draftUrl: membershipIntake.draftUrl,
          checkUrl: membershipIntake.checkUrl,
      })
    : undefined;

async function fallbackSubmit(p: MembershipApplicationPayload) {
    const f = flatten(p);
    const name = show(p.answers.name);
    const r = await submitForm("membership", f, { subject: `Membership application${name ? ` — ${name}` : ""}` });
    if (!r.ok) throw new Error(r.error);
}

export default function MembershipIntake() {
    return <Intake adapter={adapter} onSubmit={adapter ? undefined : fallbackSubmit} />;
}
