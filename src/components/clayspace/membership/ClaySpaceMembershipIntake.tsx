"use client";
/**
 * ClaySpaceMembershipIntake.tsx
 *
 * Typeform-style, one-question-per-screen membership application for Clay Space.
 * - Zero dependencies beyond React 18+. Styles are scoped (`cs-` prefix) and themed via CSS variables.
 * - Branching: eligibility gates (lessons < 1 yr, no 3-month commitment) route to a soft "not yet" ending.
 * - Tier-aware: kiln questions for tiers that load their own kilns; business questions for the Annex.
 * - Keyboard: Enter = OK, Shift+Enter = newline, A–Z picks choices, Y/N on yes/no, Esc/↑/← = back.
 * - Mobile: safe-area aware, 48px touch targets, keyboard-aware footer, no iOS zoom, Enter = newline in long answers.
 *
 * ── Data intake ───────────────────────────────────────────────────────────────
 * Everything that touches a backend goes through one `IntakeAdapter` (all hooks optional):
 *
 *   prefill()        → fill empty answers (signed-in member, CRM lookup). URL params ?first=&last=&email=&phone=&zip=&tier= also prefill.
 *   checkField()     → async server check before advancing (e.g. "this email already has an open application").
 *   uploadFile()     → eager direct-to-storage upload with progress + abort; answers keep { key, url }.
 *   saveDraft()      → debounced server-side draft (1.5 s) keyed by draftId, for cross-device resume / abandonment follow-up.
 *   submit()         → final payload + File map; return { ok:false, fieldErrors } to bounce the applicant to the bad field.
 *   track()          → analytics events (view, gated, step_complete, validation_error, file_uploaded, submit_*, abandon). No answer values.
 *
 * `createHttpAdapter()` implements the contract over fetch:
 *
 *   POST {submitUrl}            JSON payload (or multipart: `payload` + `samples[]` when no uploadUrl)
 *                               headers: Idempotency-Key: <draftId>
 *                               2xx → { applicationId? }   400/409/422 → { message?, fieldErrors?: { [questionId]: string } }
 *   POST {uploadUrl}            { filename, contentType, size, questionId, draftId } → { uploadUrl, key, url?, method?, headers? }
 *                               then PUT/POST the bytes to uploadUrl (S3/R2/GCS presigned) with progress
 *   PUT  {draftUrl}/{draftId}   { draftId, answers, currentId }
 *   GET  {checkUrl}?field=&value=   → { error?: string | null }
 *   POST {trackUrl}             IntakeEvent via navigator.sendBeacon
 *
 * Usage:
 *   const adapter = createHttpAdapter({
 *     submitUrl: "/api/membership/applications",
 *     uploadUrl: "/api/membership/uploads",
 *     draftUrl: "/api/membership/drafts",
 *     checkUrl: "/api/membership/check",
 *     trackUrl: "/api/events",
 *     headers: () => ({ "X-CSRF-Token": getCsrf() }),
 *   });
 *   <ClaySpaceMembershipIntake adapter={adapter} onComplete={({ applicationId }) => router.push(`/membership/thanks?id=${applicationId}`)} />
 *
 * For safe-area insets on iPhone, the page needs: <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 * Embedded under a site header? Set the height: <div style={{ "--mi-height": "calc(100dvh - 72px)" } as React.CSSProperties}>
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

/* ───────────────────────────── Studio config (edit me) ───────────────────────────── */

export const STUDIO = {
  name: "Clay Space",
  location: "Greenpoint, Brooklyn",
  decisionDays: 10,
  minCommitMonths: 3,
  minLessonYears: 1,
  /** Confirm current rate before launch. */
  firingRate: "3¢ per cubic inch for bisque, and again for glaze",
  email: "info@clayspacebk.com",
  /** Relative paths match the site's routes (localhost:3007 in dev). */
  classesUrl: "/classes/",
  communityAgreementsUrl: "/rules-policies/",
  faqUrl: "/faq/",
  draftKey: "clayspace.membership.draft.v1",
  /** Serve clayspace-logo.webp from your public folder at this path, or pass the `logoSrc` prop. */
  logoSrc: "/assets/img/logo/clayspace-logo.webp",
} as const;

/* ───────────────────────────── Types ───────────────────────────── */

export type Choice = { value: string; label: string; description?: string };
export type FileMeta = {
  id: string;
  name: string;
  size: number;
  type: string;
  /** ready = held in the browser (sent with submit); uploading/done/error = eager upload via adapter.uploadFile */
  status: "ready" | "uploading" | "done" | "error";
  progress?: number;
  key?: string;
  url?: string;
  error?: string;
};
export type AnswerValue = string | string[] | Record<string, string> | FileMeta[];
export type Answers = Record<string, AnswerValue | undefined>;

type Base = {
  id: string;
  section: string;
  title: string | ((a: Answers) => string);
  description?: string | ((a: Answers) => string);
  required?: boolean;
  showIf?: (a: Answers) => boolean;
};

type Field = { id: string; label: string; placeholder?: string; required?: boolean; type?: "text" | "tel" | "email" };

export type Question =
  | (Base & { kind: "statement"; cta?: string })
  | (Base & { kind: "ending" })
  | (Base & { kind: "short" | "email" | "phone" | "url" | "date"; placeholder?: string })
  | (Base & { kind: "long"; placeholder?: string; minLength?: number })
  | (Base & { kind: "single"; choices: Choice[] })
  | (Base & { kind: "multi"; choices: Choice[]; min?: number; max?: number })
  | (Base & { kind: "yesno" })
  | (Base & { kind: "fields"; fields: Field[] })
  | (Base & { kind: "matrix"; rows: Choice[]; columns: Choice[] })
  | (Base & { kind: "file"; accept: string; maxFiles: number; maxMB: number })
  | (Base & { kind: "consent"; items: Choice[] });

type FileQuestion = Extract<Question, { kind: "file" }>;

export type ReviewSummary = {
  eligible: boolean;
  requestedTier: string;
  flags: string[];
};

export type SubmissionMeta = {
  draftId: string;
  startedAt: string;
  durationMs: number;
  locale: string;
  timeZone: string;
  referrer: string;
  /** origin + path only; query string dropped because prefill params can carry PII */
  pageUrl: string;
  utm: Record<string, string>;
  userAgent: string;
  viewport: { w: number; h: number };
  /** Hidden trap field was filled. Quarantine server-side rather than trusting the client to drop it. */
  suspectedBot?: boolean;
};

export type MembershipApplicationPayload = {
  schema: "clayspace.membership.application/v1";
  submittedAt: string;
  answers: Answers;
  review: ReviewSummary;
  meta: SubmissionMeta;
};

export type SubmitResult =
  | { ok: true; applicationId?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export type IntakeEventBody =
  | { type: "view"; questionId: string; index: number; total: number }
  | { type: "gated"; questionId: string; index: number; total: number }
  | { type: "step_complete"; questionId: string; answered: boolean }
  | { type: "validation_error"; questionId: string; message: string }
  | { type: "file_uploaded"; questionId: string }
  | { type: "submit_start" }
  | { type: "submit_success"; applicationId?: string }
  | { type: "submit_error"; message: string }
  | { type: "abandon"; questionId: string };
export type IntakeEvent = IntakeEventBody & { draftId: string; at: string };

export type UploadContext = {
  questionId: string;
  draftId: string;
  signal: AbortSignal;
  onProgress: (pct: number) => void;
};

export interface IntakeAdapter {
  /** Fill empty answers on mount (signed-in member, CRM). Never overwrites what the applicant typed. */
  prefill?: () => Promise<Answers | null | undefined> | Answers | null | undefined;
  /** Server-side check before advancing. Return an error message to block, null to continue. Failures never block. */
  checkField?: (questionId: string, value: AnswerValue | undefined, answers: Answers) => Promise<string | null>;
  /** Eager upload to storage. Resolve with the storage key (and optional URL) saved into the answer. */
  uploadFile?: (file: File, ctx: UploadContext) => Promise<{ key: string; url?: string }>;
  /** Debounced server draft. */
  saveDraft?: (draft: { draftId: string; answers: Answers; currentId: string }) => Promise<void>;
  /** Final submission. */
  submit?: (payload: MembershipApplicationPayload, files: Record<string, File[]>) => Promise<SubmitResult>;
  /** Analytics. Events carry ids and counts, never answer values. */
  track?: (event: IntakeEvent) => void;
}

export type ClaySpaceMembershipIntakeProps = {
  adapter?: IntakeAdapter;
  /** Shortcut when you only need a submit callback. Ignored when adapter.submit is set. Throw to show an error. */
  onSubmit?: (payload: MembershipApplicationPayload, files: Record<string, File[]>) => Promise<void> | void;
  /** Called after a successful submit. */
  onComplete?: (result: { applicationId?: string; payload: MembershipApplicationPayload }) => void;
  /** Defaults merged under any saved draft. */
  initialAnswers?: Answers;
  /** Read ?first=&last=&email=&phone=&zip=&tier= into empty answers. Default true. */
  prefillFromUrl?: boolean;
  /** Disable localStorage draft persistence (e.g. kiosk mode). */
  disableDrafts?: boolean;
  /** Logo image URL. Defaults to STUDIO.logoSrc. */
  logoSrc?: string;
};

/* ───────────────────────────── Answer helpers ───────────────────────────── */

const str = (a: Answers, id: string): string => (typeof a[id] === "string" ? (a[id] as string) : "");
const arr = (a: Answers, id: string): string[] =>
  Array.isArray(a[id]) ? (a[id] as unknown[]).filter((x): x is string => typeof x === "string") : [];
const rec = (a: Answers, id: string): Record<string, string> => {
  const v = a[id];
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
};
const files = (a: Answers, id: string): FileMeta[] =>
  Array.isArray(a[id]) ? (a[id] as unknown[]).filter((x): x is FileMeta => typeof x === "object" && x !== null) : [];

const firstName = (a: Answers) => rec(a, "name").first?.trim() || "";
const KILN_TIERS = ["semi", "private", "annex"];
const LEVELS: Choice[] = [
  { value: "none", label: "None" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

/* ───────────────────────────── Question schema ───────────────────────────── */

export const QUESTIONS: Question[] = [
  {
    id: "welcome",
    section: "Welcome",
    kind: "statement",
    title: `Apply for a ${STUDIO.name} membership`,
    description: `Membership is for independent makers who are past the beginner stage. We ask for more than ${STUDIO.minLessonYears} year of consistent lessons or practice and a ${STUDIO.minCommitMonths}-month minimum commitment. Because community comes first, we meet every prospective member in person, and tours are by appointment only, so please don't drop in. This takes about 8 minutes. Within ${STUDIO.decisionDays} days we'll either invite you to tour or point you toward the class that will get you ready.`,
    cta: "Let's go",
  },

  /* 1 · About you */
  {
    id: "name",
    section: "About you",
    kind: "fields",
    title: "First things first, what's your name?",
    required: true,
    fields: [
      { id: "first", label: "First name", placeholder: "Jane", required: true },
      { id: "last", label: "Last name", placeholder: "Smith", required: true },
    ],
  },
  {
    id: "pronouns",
    section: "About you",
    kind: "short",
    title: (a) => `Nice to meet you${firstName(a) ? `, ${firstName(a)}` : ""}. What pronouns do you use?`,
    description: "Optional.",
    placeholder: "e.g. she/her, they/them",
  },
  { id: "email", section: "About you", kind: "email", title: "What's your email?", required: true, placeholder: "name@example.com" },
  { id: "phone", section: "About you", kind: "phone", title: "And a phone number?", description: "Optional, but it helps when scheduling your tour.", placeholder: "(718) 555-0123" },
  {
    id: "zip",
    section: "About you",
    kind: "short",
    title: "What's your ZIP code?",
    description: "Members have 24-hour access, so it helps us to know how far you'd travel.",
    placeholder: "11222",
  },
  {
    id: "referral",
    section: "About you",
    kind: "single",
    title: `How did you hear about ${STUDIO.name}?`,
    required: true,
    choices: [
      { value: "class", label: `I've taken a class at ${STUDIO.name}` },
      { value: "member", label: "A current member or friend" },
      { value: "instagram", label: "Instagram" },
      { value: "open-studios", label: "Greenpoint Open Studios / Holiday Sale" },
      { value: "search", label: "Google or a directory" },
      { value: "other", label: "Somewhere else" },
    ],
  },

  /* 2 · Eligibility */
  {
    id: "lessons",
    section: "Eligibility",
    kind: "single",
    title: "How long have you been working with clay consistently?",
    description: "Classes, school, a home studio, or a mix. Count steady practice, not a one-time workshop.",
    required: true,
    choices: [
      { value: "lt1", label: "Less than 1 year" },
      { value: "1-2", label: "1–2 years" },
      { value: "3-5", label: "3–5 years" },
      { value: "5+", label: "More than 5 years" },
    ],
  },
  {
    id: "end-lessons",
    section: "Eligibility",
    kind: "ending",
    showIf: (a) => str(a, "lessons") === "lt1",
    title: "You're not quite there yet, and that's fine.",
    description: `Membership asks for more than ${STUDIO.minLessonYears} year of consistent practice, because the members' work area has no instruction. Our intermediate, advanced and independent study classes are the way in, and students are first in line as spots open.`,
  },
  {
    id: "commit",
    section: "Eligibility",
    kind: "yesno",
    title: `Can you commit to at least ${STUDIO.minCommitMonths} months of membership?`,
    required: true,
  },
  {
    id: "end-commit",
    section: "Eligibility",
    kind: "ending",
    showIf: (a) => str(a, "commit") === "no",
    title: `Memberships start at ${STUDIO.minCommitMonths} months.`,
    description: "A shorter stint might fit better as a class session or workshop. When your schedule opens up, we'd love to hear from you again.",
  },
  {
    id: "independence",
    section: "Eligibility",
    kind: "single",
    title: "Which of these sounds most like you?",
    description: "The members' work area has no instruction, so we're looking for makers who can work on their own.",
    required: true,
    choices: [
      { value: "guided", label: "I still need guidance on some steps", description: "For example glazing, trimming, or kiln prep" },
      { value: "independent", label: "I work on my own from wedging to glazing" },
      { value: "kiln", label: "I work on my own, including loading and firing kilns" },
    ],
  },

  /* 3 · Your practice */
  {
    id: "training",
    section: "Your practice",
    kind: "multi",
    title: "Where did you learn?",
    description: "Pick all that apply.",
    required: true,
    choices: [
      { value: "clayspace", label: `Classes at ${STUDIO.name}` },
      { value: "other-studio", label: "Classes at another studio" },
      { value: "degree", label: "College or degree program (BFA, MFA, etc.)" },
      { value: "workshops", label: "Workshops or residencies" },
      { value: "apprentice", label: "Apprenticeship or mentorship" },
      { value: "self", label: "Self-taught or home studio" },
    ],
  },
  {
    id: "trainingDetail",
    section: "Your practice",
    kind: "long",
    title: "Tell us more about your training: where, with whom, and for how long?",
    description: "Optional, but it helps.",
    placeholder: "e.g. Two years of Wheel II at …, a glaze chemistry weekend with …",
  },
  {
    id: "skills",
    section: "Your practice",
    kind: "matrix",
    title: "Rate your experience in each area.",
    description: "There are no wrong answers. This tells us what support or orientation you might need.",
    required: true,
    columns: LEVELS,
    rows: [
      { value: "wheel", label: "Wheel throwing" },
      { value: "trimming", label: "Trimming & finishing" },
      { value: "handbuilding", label: "Handbuilding / sculpture" },
      { value: "surface", label: "Surface work (slip, underglaze, carving)" },
      { value: "glazing", label: "Glaze application" },
      { value: "cones", label: "Cones & firing ranges" },
      { value: "kilnLoad", label: "Loading bisque & glaze kilns" },
      { value: "kilnFire", label: "Programming & firing electric kilns" },
      { value: "casting", label: "Mold making / slip casting" },
      { value: "safety", label: "Studio safety (silica dust, wet cleanup)" },
    ],
  },
  {
    id: "focus",
    section: "Your practice",
    kind: "multi",
    title: "What's your primary focus?",
    required: true,
    max: 3,
    description: "Choose up to 3.",
    choices: [
      { value: "functional", label: "Functional / wheel-thrown ware" },
      { value: "handbuilt", label: "Handbuilt functional ware" },
      { value: "sculpture", label: "Sculpture / object-based work" },
      { value: "production", label: "Production / slip casting" },
      { value: "surface", label: "Surface design & illustration" },
      { value: "experimental", label: "Experimental / mixed media" },
    ],
  },
  {
    id: "currentWork",
    section: "Your practice",
    kind: "long",
    title: "Tell us about your practice.",
    description: "We read this part most closely. What are you making now, and what do you want to work on next?",
    required: true,
    minLength: 40,
    placeholder: "A few sentences is perfect.",
  },
  {
    id: "prevStudio",
    section: "Your practice",
    kind: "yesno",
    title: "Have you been a member of a shared or communal studio before?",
    required: true,
  },
  {
    id: "prevStudioDetail",
    section: "Your practice",
    kind: "short",
    showIf: (a) => str(a, "prevStudio") === "yes",
    title: "Where, and for how long?",
    required: true,
    placeholder: "e.g. Studio X, 2021–2024",
  },

  /* 4 · Membership fit */
  {
    id: "tier",
    section: "Membership fit",
    kind: "single",
    title: "Which membership are you interested in?",
    description: "All tiers include 24-hour access to the members' work area. Not sure? Pick the last option and we'll talk it through on your tour.",
    required: true,
    choices: [
      { value: "communal", label: "Communal · Work-Table", description: "Shared wheels and handbuilding tables, 1–2 shelves of your own" },
      { value: "semi", label: "Semi-Private · Work-Space", description: "Your own table and storage. You schedule and load your own kiln." },
      { value: "private", label: "Private · Work-Studio", description: "Your own table plus a private shelving unit, and your own kiln loads" },
      { value: "annex", label: "Work-Annex", description: "For small ceramic businesses with production or slip-casting needs" },
      { value: "unsure", label: "Not sure yet" },
    ],
  },
  {
    id: "needs",
    section: "Membership fit",
    kind: "long",
    title: "What do you need from the studio?",
    description: "Space, equipment, kiln time, storage, quiet hours, community. Whatever matters most to you.",
    required: true,
  },
  {
    id: "kilnDetail",
    section: "Membership fit",
    kind: "long",
    showIf: (a) => KILN_TIERS.includes(str(a, "tier")),
    title: "At this tier you'd schedule and load your own kiln. Tell us about your firing experience.",
    description: "Kiln types, cones, bisque and glaze loads, and anything that has gone wrong and how you handled it.",
    required: true,
    minLength: 30,
  },
  {
    id: "businessName",
    section: "Membership fit",
    kind: "short",
    showIf: (a) => str(a, "tier") === "annex",
    title: "What's your studio or business called?",
    required: true,
  },
  {
    id: "production",
    section: "Membership fit",
    kind: "long",
    showIf: (a) => str(a, "tier") === "annex",
    title: "Describe your production needs.",
    description: "Typical monthly volume, slip casting, molds, wholesale deadlines, and the space or kiln time you'd need.",
    required: true,
  },
  {
    id: "selling",
    section: "Membership fit",
    kind: "single",
    title: "Do you sell your work?",
    required: true,
    choices: [
      { value: "yes", label: "Yes" },
      { value: "hoping", label: "Not yet, but I'd like to" },
      { value: "no", label: "No, it's personal practice" },
    ],
  },
  {
    id: "channels",
    section: "Membership fit",
    kind: "multi",
    showIf: (a) => str(a, "selling") === "yes",
    title: "Where do you sell?",
    required: true,
    choices: [
      { value: "markets", label: "Markets & craft fairs" },
      { value: "online", label: "Online shop / Instagram" },
      { value: "wholesale", label: "Wholesale / retail stores" },
      { value: "galleries", label: "Galleries" },
      { value: "commissions", label: "Commissions / restaurants" },
    ],
  },
  {
    id: "schedule",
    section: "Membership fit",
    kind: "multi",
    title: "When would you usually be in the studio?",
    description: "Pick all that apply. This helps us balance the shared space.",
    required: true,
    choices: [
      { value: "wk-am", label: "Weekday mornings" },
      { value: "wk-pm", label: "Weekday afternoons" },
      { value: "wk-eve", label: "Weekday evenings" },
      { value: "weekend", label: "Weekends" },
      { value: "late", label: "Late night / early morning" },
    ],
  },
  {
    id: "frequency",
    section: "Membership fit",
    kind: "single",
    title: "How often do you expect to come in?",
    required: true,
    choices: [
      { value: "few-month", label: "A few times a month" },
      { value: "1-2wk", label: "1–2 days a week" },
      { value: "3-4wk", label: "3–4 days a week" },
      { value: "5+wk", label: "5+ days a week" },
    ],
  },
  {
    id: "startDate",
    section: "Membership fit",
    kind: "date",
    title: "When would you like to start?",
    description: "Pick a rough date. Spots open as they become available.",
    required: true,
  },

  /* 5 · Community */
  {
    id: "why",
    section: "Community",
    kind: "long",
    title: (a) => `${firstName(a) ? `${firstName(a)}, w` : "W"}hy ${STUDIO.name}?`,
    description: "What draws you to a shared studio, and to this one in particular?",
    required: true,
    minLength: 40,
  },
  {
    id: "sharedSpace",
    section: "Community",
    kind: "long",
    title: "Shared studios run on shared care. How do you approach working alongside others?",
    description: "Think about cleanup, shared equipment, kiln etiquette, noise, and helping out.",
    required: true,
    minLength: 30,
  },
  {
    id: "involvement",
    section: "Community",
    kind: "multi",
    title: "Want to get involved beyond your own work?",
    description: "Optional. Pick any that interest you.",
    choices: [
      { value: "holiday-sale", label: "Annual Holiday Sale" },
      { value: "open-studio", label: "Open Studio events" },
      { value: "teaching", label: "Teaching or assisting classes" },
      { value: "studio-tech", label: "A studio tech position" },
      { value: "cleanup", label: "Studio clean-up days" },
    ],
  },

  /* 6 · Your work */
  {
    id: "portfolioUrl",
    section: "Your work",
    kind: "url",
    title: "Share a link to your work.",
    description: "Instagram, website, or a shared folder. Optional if you upload images next.",
    placeholder: "instagram.com/yourhandle",
  },
  {
    id: "samples",
    section: "Your work",
    kind: "file",
    title: "Upload 3–10 images of recent work.",
    description: "JPG, PNG, HEIC, or a single PDF. Please add a link or upload images; this step is optional only if you added a link.",
    accept: "image/*,.heic,.pdf",
    maxFiles: 10,
    maxMB: 15,
  },

  /* 7 · Agreements */
  {
    id: "agreements",
    section: "Agreements",
    kind: "consent",
    title: "Last step: please confirm the following.",
    required: true,
    items: [
      { value: "community", label: `I've read and will follow the ${STUDIO.name} Community Agreements.` },
      { value: "no-instruction", label: "I understand the members' work area has no instruction." },
      { value: "commitment", label: `I understand there is a ${STUDIO.minCommitMonths}-month minimum membership.` },
      { value: "firing", label: `I understand firing is billed separately (${STUDIO.firingRate}).` },
      { value: "tour", label: "I understand approval is followed by an in-person studio tour before membership is offered." },
    ],
  },
  {
    id: "anythingElse",
    section: "Agreements",
    kind: "long",
    title: "Anything else we should know?",
    description: "Optional. Accessibility needs, questions, or anything else.",
  },
];

/* ───────────────────────────── Validation ───────────────────────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normalizeUrl = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);

export function validate(q: Question, a: Answers): string | null {
  const required = !!q.required;
  switch (q.kind) {
    case "statement":
    case "ending":
      return null;
    case "short":
    case "date":
      return required && !str(a, q.id).trim() ? "Please fill this in." : null;
    case "email": {
      const v = str(a, q.id).trim();
      if (!v) return required ? "Please enter your email." : null;
      return EMAIL_RE.test(v) ? null : "That email doesn't look right.";
    }
    case "phone": {
      const v = str(a, q.id).replace(/\D/g, "");
      if (!v) return required ? "Please enter a phone number." : null;
      return v.length >= 10 ? null : "Please enter a full phone number.";
    }
    case "url": {
      const v = str(a, q.id).trim();
      if (!v) return required ? "Please add a link." : null;
      try {
        const u = new URL(normalizeUrl(v));
        return u.hostname.includes(".") ? null : "That link doesn't look right.";
      } catch {
        return "That link doesn't look right.";
      }
    }
    case "long": {
      const v = str(a, q.id).trim();
      if (!v) return required ? "Please fill this in." : null;
      return q.minLength && v.length < q.minLength ? `A bit more detail, please (at least ${q.minLength} characters).` : null;
    }
    case "single":
    case "yesno":
      return required && !str(a, q.id) ? "Please choose an option." : null;
    case "multi": {
      const n = arr(a, q.id).length;
      if (required && n === 0) return "Please choose at least one.";
      if (q.min && n > 0 && n < q.min) return `Please choose at least ${q.min}.`;
      if (q.max && n > q.max) return `Please choose up to ${q.max}.`;
      return null;
    }
    case "fields": {
      const v = rec(a, q.id);
      for (const f of q.fields) {
        const val = (v[f.id] || "").trim();
        if (f.required && !val) return `Please add your ${f.label.toLowerCase()}.`;
        if (f.type === "email" && val && !EMAIL_RE.test(val)) return "That email doesn't look right.";
      }
      return null;
    }
    case "matrix": {
      const v = rec(a, q.id);
      const missing = q.rows.filter((r) => !v[r.value]);
      return required && missing.length ? `Please rate: ${missing.map((m) => m.label).join(", ")}.` : null;
    }
    case "file": {
      const list = files(a, q.id);
      if (list.some((f) => f.status === "uploading")) return "Please wait for your uploads to finish.";
      if (list.some((f) => f.status === "error")) return "Some uploads failed. Retry or remove them to continue.";
      const n = list.length;
      if (q.id === "samples" && n === 0 && !str(a, "portfolioUrl").trim()) return "Please upload images or go back and add a link.";
      return required && n === 0 ? "Please upload at least one file." : null;
    }
    case "consent": {
      const v = arr(a, q.id);
      return q.items.every((i) => v.includes(i.value)) ? null : "Please confirm each item to continue.";
    }
  }
}

/* ───────────────────────────── Staff review summary ───────────────────────────── */

const atLeast = (level: string | undefined, min: "intermediate" | "advanced") =>
  min === "intermediate" ? level === "intermediate" || level === "advanced" : level === "advanced";

export function deriveReview(a: Answers): ReviewSummary {
  const flags: string[] = [];
  const skills = rec(a, "skills");
  const tier = str(a, "tier");

  if (str(a, "independence") === "guided") flags.push("Says they still need guidance on some steps, but the members' area has no instruction.");
  if (KILN_TIERS.includes(tier) && !(atLeast(skills.kilnLoad, "intermediate") && atLeast(skills.kilnFire, "intermediate")))
    flags.push("Wants a tier where they load their own kiln, but rates kiln skills below intermediate. Schedule a kiln review.");
  if (!atLeast(skills.safety, "intermediate")) flags.push("Rates studio safety below intermediate. Cover silica and cleanup on the tour.");
  if (tier === "annex" && !atLeast(skills.casting, "intermediate") && arr(a, "focus").includes("production"))
    flags.push("Annex/production applicant with limited mold or slip-casting experience.");
  if (!str(a, "portfolioUrl").trim() && files(a, "samples").length === 0) flags.push("No work samples provided.");
  if (arr(a, "involvement").includes("studio-tech")) flags.push("Interested in a studio tech position. Send the tech inquiry.");
  if (arr(a, "involvement").includes("teaching")) flags.push("Interested in teaching or assisting.");

  return {
    eligible: str(a, "lessons") !== "lt1" && str(a, "commit") === "yes",
    requestedTier: tier || "unsure",
    flags,
  };
}

/* ───────────────────────────── HTTP adapter ───────────────────────────── */

export type HttpAdapterOptions = {
  submitUrl: string;
  /** Presign endpoint. When set, files upload eagerly and submit sends JSON only. */
  uploadUrl?: string;
  draftUrl?: string;
  checkUrl?: string;
  /** Question ids sent to checkUrl. Default ["email"]. */
  checkFields?: string[];
  trackUrl?: string;
  /** Auth / CSRF headers, resolved per request. */
  headers?: () => Record<string, string> | Promise<Record<string, string>>;
  credentials?: RequestCredentials;
  /** Retries on network errors and 5xx (exponential backoff). Default 2. */
  retries?: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url: string, init: RequestInit, retries: number): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.status < 500 || attempt >= retries) return res;
    } catch (e) {
      if (attempt >= retries || init.signal?.aborted) throw e;
    }
    await sleep(400 * 2 ** attempt + Math.random() * 250);
  }
}

async function readJson<T>(res: Response): Promise<Partial<T>> {
  try {
    return (await res.json()) as Partial<T>;
  } catch {
    return {};
  }
}

function sendWithProgress(
  url: string,
  file: File,
  method: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export function createHttpAdapter(opts: HttpAdapterOptions): IntakeAdapter {
  const retries = opts.retries ?? 2;
  const checkFields = opts.checkFields ?? ["email"];
  const baseHeaders = async () => (opts.headers ? await opts.headers() : {});

  const adapter: IntakeAdapter = {
    async submit(payload, fileMap) {
      const headers: Record<string, string> = { ...(await baseHeaders()), "Idempotency-Key": payload.meta.draftId };
      let body: BodyInit;
      const local = Object.entries(fileMap).filter(([, list]) => list.length > 0);
      if (!opts.uploadUrl && local.length) {
        const form = new FormData();
        form.append("payload", JSON.stringify(payload));
        local.forEach(([qid, list]) => list.forEach((f) => form.append(`${qid}[]`, f, f.name)));
        body = form; // browser sets the multipart boundary
      } else {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(payload);
      }
      let res: Response;
      try {
        res = await fetchWithRetry(opts.submitUrl, { method: "POST", headers, body, credentials: opts.credentials }, retries);
      } catch {
        return { ok: false, message: "We couldn't reach the server. Check your connection and try again. Your answers are saved." };
      }
      const data = await readJson<{ applicationId: string; message: string; fieldErrors: Record<string, string> }>(res);
      if (res.ok) return { ok: true, applicationId: data.applicationId };
      if (res.status === 400 || res.status === 409 || res.status === 422)
        return { ok: false, message: data.message ?? "Please check the highlighted answer.", fieldErrors: data.fieldErrors };
      return { ok: false, message: data.message ?? `Something went wrong (${res.status}). Please try again.` };
    },
  };

  if (opts.uploadUrl) {
    const uploadUrl = opts.uploadUrl;
    adapter.uploadFile = async (file, ctx) => {
      const res = await fetchWithRetry(
        uploadUrl,
        {
          method: "POST",
          headers: { ...(await baseHeaders()), "Content-Type": "application/json" },
          body: JSON.stringify({ filename: file.name, contentType: file.type, size: file.size, questionId: ctx.questionId, draftId: ctx.draftId }),
          credentials: opts.credentials,
          signal: ctx.signal,
        },
        retries
      );
      if (!res.ok) throw new Error(`Couldn't start upload (${res.status})`);
      const p = await readJson<{ uploadUrl: string; key: string; url: string; method: string; headers: Record<string, string> }>(res);
      if (!p.uploadUrl || !p.key) throw new Error("Upload service returned an invalid response");
      await sendWithProgress(p.uploadUrl, file, p.method ?? "PUT", p.headers ?? { "Content-Type": file.type || "application/octet-stream" }, ctx.signal, ctx.onProgress);
      return { key: p.key, url: p.url };
    };
  }

  if (opts.draftUrl) {
    const draftUrl = opts.draftUrl.replace(/\/$/, "");
    adapter.saveDraft = async (draft) => {
      await fetch(`${draftUrl}/${encodeURIComponent(draft.draftId)}`, {
        method: "PUT",
        headers: { ...(await baseHeaders()), "Content-Type": "application/json" },
        body: JSON.stringify(draft),
        credentials: opts.credentials,
        keepalive: true,
      });
    };
  }

  if (opts.checkUrl) {
    const checkUrl = opts.checkUrl;
    adapter.checkField = async (questionId, value) => {
      if (!checkFields.includes(questionId) || typeof value !== "string" || !value.trim()) return null;
      try {
        const qs = new URLSearchParams({ field: questionId, value: value.trim() });
        const res = await fetch(`${checkUrl}?${qs}`, { headers: await baseHeaders(), credentials: opts.credentials });
        if (!res.ok) return null;
        const data = await readJson<{ error: string | null }>(res);
        return data.error ?? null;
      } catch {
        return null; // never block an applicant on a flaky check
      }
    };
  }

  if (opts.trackUrl) {
    const trackUrl = opts.trackUrl;
    adapter.track = (event) => {
      const body = JSON.stringify(event);
      try {
        if (navigator.sendBeacon?.(trackUrl, new Blob([body], { type: "application/json" }))) return;
      } catch {
        /* fall through */
      }
      void fetch(trackUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    };
  }

  return adapter;
}

/* ───────────────────────────── Component internals ───────────────────────────── */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const resolve = (v: string | ((a: Answers) => string) | undefined, a: Answers) => (typeof v === "function" ? v(a) : v);
const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["radio", "checkbox", "file"].includes((el as HTMLInputElement).type)));
const answerable = (q: Question) => q.kind !== "statement" && q.kind !== "ending";
const visibleFor = (a: Answers) => QUESTIONS.filter((q) => !q.showIf || q.showIf(a));
const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const omit = (o: Record<string, string>, k: string) => {
  if (!(k in o)) return o;
  const next = { ...o };
  delete next[k];
  return next;
};

const isEmpty = (v: AnswerValue | undefined) =>
  v === undefined || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && !Array.isArray(v) && Object.values(v).every((x) => !x));

function fillEmpty(base: Answers, extra: Answers | null | undefined): Answers {
  if (!extra) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && isEmpty(out[k])) out[k] = v;
  return out;
}

type DraftRecord = { draftId?: string; answers?: Answers; currentId?: string };
function readDraft(): DraftRecord {
  try {
    const raw = window.localStorage.getItem(STUDIO.draftKey);
    return raw ? (JSON.parse(raw) as DraftRecord) : {};
  } catch {
    return {};
  }
}
function writeDraft(d: DraftRecord) {
  try {
    window.localStorage.setItem(STUDIO.draftKey, JSON.stringify(d));
  } catch {
    /* storage unavailable; drafts are best-effort */
  }
}
function clearDraft() {
  try {
    window.localStorage.removeItem(STUDIO.draftKey);
  } catch {
    /* ignore */
  }
}

/** Only already-uploaded files survive a reload; in-browser File objects can't be serialized. */
function persistable(a: Answers): Answers {
  const out: Answers = {};
  for (const q of QUESTIONS) {
    const v = a[q.id];
    if (v === undefined) continue;
    out[q.id] = q.kind === "file" ? files(a, q.id).filter((f) => f.status === "done" && !!f.key) : v;
  }
  return out;
}

function urlPrefill(): Answers {
  if (typeof window === "undefined") return {};
  const p = new URLSearchParams(window.location.search);
  const out: Answers = {};
  const first = p.get("first");
  const last = p.get("last");
  if (first || last) out.name = { first: first ?? "", last: last ?? "" };
  for (const k of ["email", "phone", "zip"]) {
    const v = p.get(k);
    if (v) out[k] = v;
  }
  const tier = p.get("tier");
  const tierQ = QUESTIONS.find((q) => q.id === "tier");
  if (tier && tierQ?.kind === "single" && tierQ.choices.some((c) => c.value === tier)) out.tier = tier;
  return out;
}

function readUtm(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const out: Record<string, string> = {};
  new URLSearchParams(window.location.search).forEach((v, k) => {
    if (k.startsWith("utm_")) out[k] = v;
  });
  return out;
}

function buildMeta(draftId: string, startedAt: number): SubmissionMeta {
  const w = typeof window !== "undefined";
  return {
    draftId,
    startedAt: new Date(startedAt).toISOString(),
    durationMs: Date.now() - startedAt,
    locale: w ? navigator.language : "",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    referrer: w ? document.referrer : "",
    pageUrl: w ? `${window.location.origin}${window.location.pathname}` : "",
    utm: readUtm(),
    userAgent: w ? navigator.userAgent : "",
    viewport: w ? { w: window.innerWidth, h: window.innerHeight } : { w: 0, h: 0 },
  };
}

function collectFiles(a: Answers, store: Map<string, File>): Record<string, File[]> {
  const out: Record<string, File[]> = {};
  for (const q of QUESTIONS) {
    if (q.kind !== "file") continue;
    const list = files(a, q.id)
      .filter((m) => m.status === "ready")
      .map((m) => store.get(m.id))
      .filter((f): f is File => !!f);
    if (list.length) out[q.id] = list;
  }
  return out;
}

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}

/** True while an on-screen keyboard is covering the bottom of the viewport. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const on = () => setOpen(window.innerHeight - vv.height > 140);
    on();
    vv.addEventListener("resize", on);
    return () => vv.removeEventListener("resize", on);
  }, []);
  return open;
}

/* ───────────────────────────── Component ───────────────────────────── */

export default function ClaySpaceMembershipIntake({
  adapter,
  onSubmit,
  onComplete,
  initialAnswers,
  prefillFromUrl = true,
  disableDrafts = false,
  logoSrc = STUDIO.logoSrc,
}: ClaySpaceMembershipIntakeProps) {
  const [boot] = useState<DraftRecord>(() => (disableDrafts || typeof window === "undefined" ? {} : readDraft()));
  const [draftId] = useState(() => boot.draftId ?? uid());
  const startedAt = useRef(0);
  useEffect(() => { startedAt.current = Date.now(); }, []);

  const [answers, setAnswers] = useState<Answers>(() => {
    const base: Answers = { ...(initialAnswers ?? {}), ...(boot.answers ?? {}) };
    return prefillFromUrl ? fillEmpty(base, urlPrefill()) : base;
  });
  const [currentId, setCurrentId] = useState<string>(() =>
    boot.currentId && QUESTIONS.some((q) => q.id === boot.currentId) ? boot.currentId : QUESTIONS[0].id
  );
  const [direction, setDirection] = useState<"up" | "down">("down");
  const [error, setError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"editing" | "checking" | "submitting" | "done">("editing");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fileObjects = useRef(new Map<string, File>());
  const uploads = useRef(new Map<string, AbortController>());
  const advanceTimer = useRef<number | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const coarse = useMedia("(pointer: coarse)");
  const kbOpen = useKeyboardOpen();

  const visible = useMemo(() => visibleFor(answers), [answers]);
  const index = Math.max(0, visible.findIndex((q) => q.id === currentId));
  const q = visible[index];
  const activeId = q?.id ?? QUESTIONS[0].id;
  const isLast = index === visible.length - 1;
  const progress = visible.length > 1 ? index / (visible.length - 1) : 0;

  // Refs for async callbacks and unload handlers
  const answersRef = useRef(answers);
  const statusRef = useRef(status);
  const activeRef = useRef(activeId);
  useLayoutEffect(() => {
    answersRef.current = answers;
    statusRef.current = status;
    activeRef.current = activeId;
  });

  const emit = useCallback(
    (e: IntakeEventBody) => {
      try {
        adapter?.track?.({ ...e, draftId, at: new Date().toISOString() });
      } catch {
        /* analytics must never break the form */
      }
    },
    [adapter, draftId]
  );

  // Adapter prefill (fills only empty answers)
  useEffect(() => {
    if (!adapter?.prefill) return;
    let alive = true;
    Promise.resolve(adapter.prefill())
      .then((p) => alive && setAnswers((prev) => fillEmpty(prev, p)))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Local draft
  useEffect(() => {
    if (disableDrafts || status === "done") return;
    writeDraft({ draftId, answers: persistable(answers), currentId: activeId });
  }, [answers, activeId, disableDrafts, draftId, status]);

  // Server draft (debounced, skipped until there's something to save)
  useEffect(() => {
    if (!adapter?.saveDraft || status === "done" || Object.keys(answers).length === 0) return;
    const t = window.setTimeout(() => {
      adapter.saveDraft?.({ draftId, answers: persistable(answers), currentId: activeId }).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(t);
  }, [answers, activeId, adapter, draftId, status]);

  // Per-screen: analytics + focus (desktop only; on touch, focusing pops the keyboard mid-transition)
  useEffect(() => {
    // a new screen starts without the previous screen's error
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null);
    if (q) emit({ type: q.kind === "ending" ? "gated" : "view", questionId: q.id, index, total: visible.length });
    if (coarse) return;
    const t = window.setTimeout(() => {
      const el = stageRef.current?.querySelector<HTMLElement>("input:not([type=file]):not([type=radio]):not([type=checkbox]), textarea");
      (el ?? stageRef.current)?.focus({ preventScroll: true });
    }, 360);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // Scroll each new screen to the top (matters on small screens where the stage scrolls)
  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 });
  }, [activeId]);

  // Abandonment + cleanup
  useEffect(() => {
    const onHide = () => {
      if (statusRef.current !== "done") emit({ type: "abandon", questionId: activeRef.current });
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [emit]);
  useEffect(() => {
    const active = uploads.current;
    return () => active.forEach((c) => c.abort());
  }, []);

  const set = useCallback((id: string, value: AnswerValue | undefined) => {
    setError(null);
    setServerErrors((prev) => omit(prev, id));
    setAnswers((prev) => ({ ...prev, [id]: value }));
  }, []);

  const submit = useCallback(
    async (final: Answers) => {
      setStatus("submitting");
      setSubmitError(null);
      emit({ type: "submit_start" });
      const url = str(final, "portfolioUrl").trim();
      const payload: MembershipApplicationPayload = {
        schema: "clayspace.membership.application/v1",
        submittedAt: new Date().toISOString(),
        answers: { ...final, portfolioUrl: url ? normalizeUrl(url) : undefined },
        review: deriveReview(final),
        meta: { ...buildMeta(draftId, startedAt.current), suspectedBot: !!honeypot.current?.value },
      };
      const fileMap = collectFiles(final, fileObjects.current);

      const fail = (message: string, fieldErrors?: Record<string, string>) => {
        setStatus("editing");
        setSubmitError(message);
        emit({ type: "submit_error", message });
        if (fieldErrors && Object.keys(fieldErrors).length) {
          setServerErrors(fieldErrors);
          const first = visibleFor(final).find((x) => fieldErrors[x.id]);
          if (first) {
            setDirection("up");
            setCurrentId(first.id);
          }
        }
      };

      try {
        let result: SubmitResult;
        if (adapter?.submit) result = await adapter.submit(payload, fileMap);
        else if (onSubmit) {
          await onSubmit(payload, fileMap);
          result = { ok: true };
        } else {
          console.info("[ClaySpaceMembershipIntake] submission (no adapter)", payload, fileMap);
          result = { ok: true };
        }
        if (!result.ok) return fail(result.message, result.fieldErrors);
        if (!disableDrafts) clearDraft();
        setStatus("done");
        emit({ type: "submit_success", applicationId: result.applicationId });
        onComplete?.({ applicationId: result.applicationId, payload });
      } catch (e) {
        fail(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      }
    },
    [adapter, disableDrafts, draftId, emit, onComplete, onSubmit]
  );

  const goNext = useCallback(
    async (from: Answers = answersRef.current) => {
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
      if (statusRef.current !== "editing") return;
      const vis = visibleFor(from);
      const i = vis.findIndex((x) => x.id === activeRef.current);
      const cur = vis[i];
      if (!cur || cur.kind === "ending") return;

      const err = validate(cur, from) ?? serverErrors[cur.id] ?? null;
      if (err) {
        setError(err);
        emit({ type: "validation_error", questionId: cur.id, message: err });
        return;
      }
      if (adapter?.checkField && answerable(cur)) {
        setStatus("checking");
        let remote: string | null = null;
        try {
          remote = await adapter.checkField(cur.id, from[cur.id], from);
        } catch {
          remote = null;
        }
        setStatus("editing");
        if (remote) {
          const msg = remote;
          setServerErrors((p) => ({ ...p, [cur.id]: msg }));
          emit({ type: "validation_error", questionId: cur.id, message: msg });
          return;
        }
      }
      if (answerable(cur)) emit({ type: "step_complete", questionId: cur.id, answered: !isEmpty(from[cur.id]) });
      if (i === vis.length - 1) {
        void submit(from);
        return;
      }
      setDirection("down");
      setCurrentId(vis[i + 1].id);
    },
    [adapter, emit, serverErrors, submit]
  );

  const goBack = useCallback(() => {
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    if (index === 0 || statusRef.current === "submitting") return;
    setDirection("up");
    setCurrentId(visible[index - 1].id);
  }, [index, visible]);

  /** Select + auto-advance (Typeform behaviour for single choice / yes-no). */
  const choose = useCallback(
    (id: string, value: string) => {
      const next = { ...answersRef.current, [id]: value };
      set(id, value);
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
      advanceTimer.current = window.setTimeout(() => void goNext(next), 320);
    },
    [goNext, set]
  );

  const toggle = useCallback(
    (id: string, value: string, max?: number) => {
      const cur = arr(answersRef.current, id);
      set(id, cur.includes(value) ? cur.filter((v) => v !== value) : max && cur.length >= max ? cur : [...cur, value]);
    },
    [set]
  );

  /* ── Files ── */

  const patchFile = useCallback((qid: string, fid: string, patch: Partial<FileMeta>) => {
    setAnswers((prev) => ({ ...prev, [qid]: files(prev, qid).map((f) => (f.id === fid ? { ...f, ...patch } : f)) }));
  }, []);

  const startUpload = useCallback(
    (qid: string, meta: FileMeta) => {
      const file = fileObjects.current.get(meta.id);
      if (!adapter?.uploadFile || !file) return;
      uploads.current.get(meta.id)?.abort();
      const ctl = new AbortController();
      uploads.current.set(meta.id, ctl);
      patchFile(qid, meta.id, { status: "uploading", progress: 0, error: undefined });
      adapter
        .uploadFile(file, { questionId: qid, draftId, signal: ctl.signal, onProgress: (pct) => patchFile(qid, meta.id, { progress: pct }) })
        .then((r) => {
          patchFile(qid, meta.id, { status: "done", progress: 100, key: r.key, url: r.url });
          emit({ type: "file_uploaded", questionId: qid });
        })
        .catch((e: unknown) => {
          if (!ctl.signal.aborted) patchFile(qid, meta.id, { status: "error", error: e instanceof Error ? e.message : "Upload failed" });
        })
        .finally(() => {
          if (uploads.current.get(meta.id) === ctl) uploads.current.delete(meta.id);
        });
    },
    [adapter, draftId, emit, patchFile]
  );

  const addFiles = (fq: FileQuestion, list: FileList | null) => {
    if (!list?.length) return;
    const existing = files(answersRef.current, fq.id);
    const room = Math.max(0, fq.maxFiles - existing.length);
    const incoming = Array.from(list);
    const limit = fq.maxMB * 1024 * 1024;
    const fits = incoming.filter((f) => f.size <= limit);
    const accepted = fits.slice(0, room);
    const metas: FileMeta[] = accepted.map((f) => {
      const id = uid();
      fileObjects.current.set(id, f);
      return { id, name: f.name, size: f.size, type: f.type, status: adapter?.uploadFile ? "uploading" : "ready", progress: 0 };
    });
    set(fq.id, [...existing, ...metas]);
    metas.forEach((m) => startUpload(fq.id, m));
    if (fits.length < incoming.length) setError(`${incoming.length - fits.length} file(s) over ${fq.maxMB} MB were skipped.`);
    else if (accepted.length < fits.length) setError(`Only ${fq.maxFiles} files allowed. Extra files were skipped.`);
  };

  const removeFile = (qid: string, fid: string) => {
    uploads.current.get(fid)?.abort();
    uploads.current.delete(fid);
    fileObjects.current.delete(fid);
    set(qid, files(answersRef.current, qid).filter((f) => f.id !== fid));
  };

  const resetAll = () => {
    uploads.current.forEach((c) => c.abort());
    uploads.current.clear();
    fileObjects.current.clear();
    if (!disableDrafts) clearDraft();
    setAnswers({});
    setServerErrors({});
    setSubmitError(null);
    setDirection("up");
    setCurrentId(QUESTIONS[0].id);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (statusRef.current !== "editing" || !q) return;
      const t = e.target as HTMLElement | null;
      if (e.key === "Enter" && !e.shiftKey) {
        if (t?.tagName === "BUTTON" || t?.tagName === "A" || t?.tagName === "LABEL") return;
        if (t?.tagName === "TEXTAREA" && coarse) return; // touch keyboards have no Shift+Enter: Enter = newline
        e.preventDefault();
        void goNext();
        return;
      }
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape" || e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        goBack();
        return;
      }
      const k = e.key.toUpperCase();
      if (q.kind === "yesno" && (k === "Y" || k === "N")) choose(q.id, k === "Y" ? "yes" : "no");
      else if (q.kind === "single" || q.kind === "multi") {
        const i = LETTERS.indexOf(k);
        if (i >= 0 && i < q.choices.length) {
          if (q.kind === "single") choose(q.id, q.choices[i].value);
          else toggle(q.id, q.choices[i].value, q.max);
        }
      } else if (q.kind === "consent") {
        const i = LETTERS.indexOf(k);
        if (i >= 0 && i < q.items.length) toggle(q.id, q.items[i].value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, coarse, goNext, goBack, choose, toggle]);

  /* ── Renderers ── */

  const enterHint = isLast ? "send" : "next";

  const textAttrs = (qq: Question): React.InputHTMLAttributes<HTMLInputElement> => {
    switch (qq.kind) {
      case "email":
        return { type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false };
      case "phone":
        return { type: "tel", inputMode: "tel", autoComplete: "tel" };
      case "url":
        return { type: "url", inputMode: "url", autoComplete: "url", autoCapitalize: "none", autoCorrect: "off", spellCheck: false };
      case "date":
        return { type: "date" };
      default:
        return qq.id === "zip"
          ? { type: "text", inputMode: "numeric", autoComplete: "postal-code", pattern: "[0-9]*", maxLength: 10 }
          : { type: "text", autoComplete: qq.id === "pronouns" ? "off" : "on", autoCapitalize: "sentences" };
    }
  };

  const renderInput = (qq: Question) => {
    switch (qq.kind) {
      case "statement":
      case "ending":
        return null;
      case "short":
      case "email":
      case "phone":
      case "url":
      case "date":
        return (
          <input
            className="cs-line"
            {...textAttrs(qq)}
            enterKeyHint={enterHint}
            placeholder={qq.placeholder ?? (qq.kind === "date" ? undefined : "Type your answer here…")}
            value={str(answers, qq.id)}
            onChange={(e) => set(qq.id, e.target.value)}
            aria-label={resolve(qq.title, answers)}
            aria-invalid={!!(error || serverErrors[qq.id]) || undefined}
          />
        );
      case "long":
        return (
          <textarea
            className="cs-area"
            rows={coarse ? 5 : 4}
            enterKeyHint={coarse ? "enter" : enterHint}
            autoCapitalize="sentences"
            placeholder={qq.placeholder ?? "Type your answer here…"}
            value={str(answers, qq.id)}
            onChange={(e) => set(qq.id, e.target.value)}
            aria-label={resolve(qq.title, answers)}
            aria-invalid={!!(error || serverErrors[qq.id]) || undefined}
          />
        );
      case "fields":
        return (
          <div className="cs-fields">
            {qq.fields.map((f, i) => (
              <label key={f.id} className="cs-field">
                <span>
                  {f.label}
                  {f.required ? " *" : ""}
                </span>
                <input
                  className="cs-line"
                  type={f.type ?? "text"}
                  autoComplete={f.id === "first" ? "given-name" : f.id === "last" ? "family-name" : "on"}
                  autoCapitalize="words"
                  autoCorrect="off"
                  enterKeyHint={i < qq.fields.length - 1 ? "next" : enterHint}
                  placeholder={f.placeholder}
                  value={rec(answers, qq.id)[f.id] ?? ""}
                  onChange={(e) => set(qq.id, { ...rec(answersRef.current, qq.id), [f.id]: e.target.value })}
                  onKeyDown={(e) => {
                    // On the first field, Enter jumps to the next field instead of validating the whole group
                    if (e.key === "Enter" && i < qq.fields.length - 1) {
                      e.preventDefault();
                      e.stopPropagation();
                      (e.currentTarget.closest(".cs-fields")?.querySelectorAll("input")[i + 1] as HTMLInputElement | undefined)?.focus();
                    }
                  }}
                />
              </label>
            ))}
          </div>
        );
      case "yesno":
        return (
          <div className="cs-choices cs-row" role="radiogroup">
            {[
              { value: "yes", label: "Yes", key: "Y" },
              { value: "no", label: "No", key: "N" },
            ].map((c) => {
              const on = str(answers, qq.id) === c.value;
              return (
                <button type="button" key={c.value} role="radio" aria-checked={on} className={`cs-choice ${on ? "is-on" : ""}`} onClick={() => choose(qq.id, c.value)}>
                  <kbd>{c.key}</kbd>
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        );
      case "single":
      case "multi": {
        const selected = qq.kind === "single" ? [str(answers, qq.id)] : arr(answers, qq.id);
        return (
          <div className="cs-choices" role={qq.kind === "single" ? "radiogroup" : "group"}>
            {qq.choices.map((c, i) => {
              const on = selected.includes(c.value);
              return (
                <button
                  type="button"
                  key={c.value}
                  role={qq.kind === "single" ? "radio" : "checkbox"}
                  aria-checked={on}
                  className={`cs-choice ${on ? "is-on" : ""}`}
                  onClick={() => (qq.kind === "single" ? choose(qq.id, c.value) : toggle(qq.id, c.value, qq.max))}
                >
                  <kbd>{LETTERS[i]}</kbd>
                  <span className="cs-choice-text">
                    <span>{c.label}</span>
                    {c.description && <small>{c.description}</small>}
                  </span>
                  {on && (
                    <span className="cs-check" aria-hidden>
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      }
      case "consent": {
        const selected = arr(answers, qq.id);
        return (
          <div className="cs-choices" role="group">
            {qq.items.map((c, i) => {
              const on = selected.includes(c.value);
              return (
                <button type="button" key={c.value} role="checkbox" aria-checked={on} className={`cs-choice ${on ? "is-on" : ""}`} onClick={() => toggle(qq.id, c.value)}>
                  <kbd>{LETTERS[i]}</kbd>
                  <span className="cs-choice-text">{c.label}</span>
                  {on && (
                    <span className="cs-check" aria-hidden>
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
            <span className="cs-links">
              <a className="cs-link" href={STUDIO.communityAgreementsUrl} target="_blank" rel="noreferrer">
                Community Agreements ↗
              </a>
              <a className="cs-link" href={STUDIO.faqUrl} target="_blank" rel="noreferrer">
                FAQ ↗
              </a>
            </span>
          </div>
        );
      }
      case "matrix": {
        const v = rec(answers, qq.id);
        return (
          <div className="cs-matrix">
            {qq.rows.map((r) => (
              <div className="cs-mrow" key={r.value}>
                <div className="cs-mlabel">{r.label}</div>
                <div className="cs-seg" role="radiogroup" aria-label={r.label}>
                  {qq.columns.map((c) => (
                    <button
                      type="button"
                      key={c.value}
                      role="radio"
                      aria-checked={v[r.value] === c.value}
                      className={v[r.value] === c.value ? "is-on" : ""}
                      onClick={() => set(qq.id, { ...rec(answersRef.current, qq.id), [r.value]: c.value })}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
      }
      case "file": {
        const list = files(answers, qq.id);
        return (
          <div>
            <label
              className="cs-drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(qq, e.dataTransfer.files);
              }}
            >
              <input
                type="file"
                multiple
                accept={qq.accept}
                onChange={(e) => {
                  addFiles(qq, e.target.files);
                  e.target.value = ""; // allow re-picking the same file
                }}
              />
              <span className="cs-drop-icon" aria-hidden>
                ⬆
              </span>
              <span>{coarse ? <b>Choose photos or files</b> : <><b>Choose files</b> or drag them here</>}</span>
              <small>
                Up to {qq.maxFiles} files, {qq.maxMB} MB each
              </small>
            </label>
            {list.length > 0 && (
              <ul className="cs-files">
                {list.map((f) => (
                  <li key={f.id} className={`is-${f.status}`}>
                    <span className="cs-fname">{f.name}</span>
                    <small>
                      {f.status === "uploading" ? `${f.progress ?? 0}%` : f.status === "error" ? f.error ?? "Failed" : `${(f.size / 1024 / 1024).toFixed(1)} MB`}
                    </small>
                    {f.status === "error" && (
                      <button type="button" className="cs-retry" onClick={() => startUpload(qq.id, f)}>
                        Retry
                      </button>
                    )}
                    <button type="button" className="cs-x" onClick={() => removeFile(qq.id, f.id)} aria-label={`Remove ${f.name}`}>
                      ×
                    </button>
                    {f.status === "uploading" && <span className="cs-fbar" style={{ width: `${f.progress ?? 0}%` }} aria-hidden />}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      }
    }
  };

  const rootClass = `cs-root${kbOpen ? " is-kb" : ""}${coarse ? " is-touch" : ""}`;

  /* ── Screens ── */

  if (status === "done") {
    const name = firstName(answers);
    return (
      <div className={rootClass}>
        <Styles />
        <div className="cs-art" aria-hidden>
          <Icon name="heart" />
        </div>
        <div className="cs-stage">
          <div className="cs-q cs-enter-down">
            <div className="cs-badge">Application received</div>
            <h1 className="cs-title">Thank you{name ? `, ${name}` : ""}.</h1>
            <p className="cs-desc">
              We&rsquo;ll review your application and get back to you within {STUDIO.decisionDays} days. If it&rsquo;s a fit, we&rsquo;ll invite you to schedule a studio
              tour so you can see the space and meet the community. Questions in the meantime? Write to{" "}
              <a className="cs-link" href={`mailto:${STUDIO.email}`}>
                {STUDIO.email}
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!q) return null;
  const title = resolve(q.title, answers);
  const desc = resolve(q.description, answers);
  const showOk = q.kind !== "single" && q.kind !== "yesno" && q.kind !== "ending";
  const shownError = error ?? serverErrors[q.id] ?? null;
  const busy = status === "checking" || status === "submitting";

  return (
    <div className={rootClass}>
      <Styles />
      <div className="cs-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Application progress">
        <div style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <header className="cs-head">
        <Link className="cs-logo" href="/" aria-label={`${STUDIO.name} home`}>
          <img src={logoSrc} alt={STUDIO.name} width={240} height={176} decoding="async" />
        </Link>
      </header>

      <div key={`art-${q.id}`} className="cs-art" aria-hidden>
        <Icon name={QUESTION_ICONS[q.id] ?? "sparkle"} />
      </div>

      {/* Honeypot: invisible to people, tempting to bots */}
      <input ref={honeypot} className="cs-hp" type="text" name="cs_hp_7f3a" tabIndex={-1} autoComplete="off" aria-hidden data-lpignore="true" data-1p-ignore />

      <main className="cs-stage" ref={stageRef} tabIndex={-1}>
        <section key={q.id} className={`cs-q cs-enter-${direction}`} aria-live="polite">
          <h1 className={`cs-title ${q.kind === "statement" ? "is-hero" : ""}`}>
            {title}
            {q.required && answerable(q) && <span className="cs-req"> *</span>}
          </h1>
          {desc && <p className="cs-desc">{desc}</p>}

          <div className="cs-input">{renderInput(q)}</div>

          {shownError && (
            <div className="cs-error" role="alert">
              ⚠ {shownError}
            </div>
          )}
          {submitError && isLast && !shownError && (
            <div className="cs-error" role="alert">
              ⚠ {submitError}
            </div>
          )}

          {q.kind === "ending" && (
            <div className="cs-actions">
              <a className="cs-btn" href={STUDIO.classesUrl}>
                Explore classes →
              </a>
              <button type="button" className="cs-btn is-ghost" onClick={goBack}>
                ← Change my answer
              </button>
            </div>
          )}

          {showOk && (
            <div className="cs-actions">
              <button type="button" className="cs-btn" onClick={() => void goNext()} disabled={busy} aria-busy={busy || undefined}>
                {status === "submitting"
                  ? "Submitting…"
                  : status === "checking"
                    ? "Checking…"
                    : isLast
                      ? "Submit application"
                      : q.kind === "statement"
                        ? q.cta ?? "Start"
                        : "OK ✓"}
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="cs-foot">
        <span className="cs-hint">
          <button type="button" className="cs-reset" onClick={resetAll}>
            Start over
          </button>
          <span className="cs-foot-email">
            {" · "}Prefer email?{" "}
            <a className="cs-link" href={`mailto:${STUDIO.email}`}>
              {STUDIO.email}
            </a>
          </span>
        </span>
        <div className="cs-nav">
          <button type="button" onClick={goBack} disabled={index === 0 || busy} aria-label="Previous question">
            ←
          </button>
          <button type="button" onClick={() => void goNext()} disabled={q.kind === "ending" || isLast || busy} aria-label="Next question">
            →
          </button>
        </div>
      </footer>
    </div>
  );
}

/* ───────────────────────────── Icons (inline SVG, 24×24, stroke = currentColor) ───────────────────────────── */

const ICON_PATHS = {
  account: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>,
  smiley: <><circle cx="12" cy="12" r="9" /><path d="M8 14.5c1 1.4 2.4 2 4 2s3-.6 4-2" /><path d="M9 9.5h.01M15 9.5h.01" strokeWidth={2.6} /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></>,
  phone: <path d="M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5L16 13.5l5 2V19a2 2 0 0 1-2 2C10.2 21 3 13.8 3 5a2 2 0 0 1 2-2Z" />,
  pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  megaphone: <><path d="M3 10v4a1 1 0 0 0 1 1h3l9 5V4L7 9H4a1 1 0 0 0-1 1Z" /><path d="M7 15l1.5 5M19.5 9.5a3.5 3.5 0 0 1 0 5" /></>,
  hourglass: <><path d="M6 3h12M6 21h12" /><path d="M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" /></>,
  calendarCheck: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></>,
  cap: <><path d="M2 9.5 12 5l10 4.5-10 4.5L2 9.5Z" /><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9.5V15" /></>,
  book: <><path d="M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2V5Z" /><path d="M4 20a2 2 0 0 0 2 1h14v-3" /></>,
  sliders: <><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  vase: <><path d="M8 3h8M9.5 3v2.5C6 7 4.5 9.8 4.5 13c0 4.4 3.4 8 7.5 8s7.5-3.6 7.5-8c0-3.2-1.5-6-5-7.5V3" /><path d="M5 12.5c4 1.3 10 1.3 14 0" /></>,
  building: <><path d="M4 21V5l8-2v18M12 7l8 2v12M2 21h20" /><path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2" /></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15M15 6v15" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>,
  wrench: <path d="M14.5 6.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 1 5-5l-2.5 2.5.5 2 2 .5 2.5-2.5" />,
  flame: <path d="M12 21c-3.9 0-7-2.8-7-6.5 0-4.5 4-6.5 4-11 3 2 5 4.5 5.5 7.5.8-.8 1.3-2 1.5-3 1.6 1.7 3 4 3 6.5 0 3.7-3.1 6.5-7 6.5Z" />,
  store: <><path d="M4 10v10h16V10M3 4h18l-1 6H4L3 4Z" /><path d="M10 20v-5h4v5" /></>,
  boxes: <><path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5v-7Z" /><path d="M3 8.5 12 13l9-4.5M12 13v7" /></>,
  tag: <><path d="M3 3h8l10 10-8 8L3 11V3Z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  bag: <><path d="M5 8h14l-1 13H6L5 8Z" /><path d="M9 10V6a3 3 0 0 1 6 0v4" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  repeat: <><path d="M17 2l3 3-3 3" /><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3" /><path d="M20 13v2a4 4 0 0 1-4 4H4" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  heart: <path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20Z" />,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.6 3.1-6 7-6s7 2.4 7 6" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.4.6 4 2.8 4 6" /></>,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
  link: <><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="9.5" r="1.8" /><path d="m3 17 5-5 4 4 3-3 6 6" /></>,
  shield: <><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z" /><path d="m8.5 12 2.5 2.5 4.5-4.5" /></>,
  message: <path d="M4 5h16v11H9l-5 4V5Z" />,
  sprout: <><path d="M12 21v-9" /><path d="M12 12C12 8 9 6 5 6c0 4 3 6 7 6ZM12 10c0-3.5 2.5-6 7-6 0 4-3 6-7 6Z" /></>,
  sparkle: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
} satisfies Record<string, React.ReactNode>;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      {ICON_PATHS[name]}
    </svg>
  );
}

/** One icon per screen, keyed by question id. */
export const QUESTION_ICONS: Record<string, IconName> = {
  welcome: "vase",
  name: "account",
  pronouns: "smiley",
  email: "mail",
  phone: "phone",
  zip: "pin",
  referral: "megaphone",
  lessons: "hourglass",
  "end-lessons": "sprout",
  commit: "calendarCheck",
  "end-commit": "sprout",
  independence: "compass",
  training: "cap",
  trainingDetail: "book",
  skills: "sliders",
  focus: "target",
  currentWork: "vase",
  prevStudio: "building",
  prevStudioDetail: "map",
  tier: "layers",
  needs: "wrench",
  kilnDetail: "flame",
  businessName: "store",
  production: "boxes",
  selling: "tag",
  channels: "bag",
  schedule: "calendar",
  frequency: "repeat",
  startDate: "flag",
  why: "heart",
  sharedSpace: "users",
  involvement: "star",
  portfolioUrl: "link",
  samples: "image",
  agreements: "shield",
  anythingElse: "message",
};

/* ───────────────────────────── Styles (scoped, themeable, mobile-first fixes) ───────────────────────────── */

function Styles() {
  return (
    <style>{`
.cs-root{
  --mi-bg:var(--cs-cream); --mi-ink:var(--cs-oxblood); --mi-muted:color-mix(in srgb, var(--cs-oxblood) 62%, transparent); --mi-accent:var(--cs-orange); --mi-accent-ink:#fff;
  --mi-line:var(--cs-oxblood-a22); --mi-chip:color-mix(in srgb, var(--cs-orange) 8%, transparent); --mi-chip-on:color-mix(in srgb, var(--cs-orange) 18%, transparent); --mi-err:var(--cs-bad);
  --mi-font:"ApfelGrotezk",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
  --mi-display:"ApfelGrotezk",ui-sans-serif,system-ui,sans-serif;
  --mi-safe-t:env(safe-area-inset-top,0px); --mi-safe-b:env(safe-area-inset-bottom,0px);
  --mi-safe-l:env(safe-area-inset-left,0px); --mi-safe-r:env(safe-area-inset-right,0px);
  position:relative; height:100vh; height:var(--mi-height,100dvh); background:var(--mi-bg); color:var(--mi-ink);
  font-family:var(--mi-font); display:flex; flex-direction:column; overflow:hidden;
  -webkit-text-size-adjust:100%; text-size-adjust:100%;
}
.cs-root *{box-sizing:border-box}
.cs-root button,.cs-root a,.cs-root label{-webkit-tap-highlight-color:transparent;touch-action:manipulation}

/* Layering */
.cs-head,.cs-stage{position:relative;z-index:1}
.cs-progress{position:absolute;z-index:2;top:0;left:0;right:0;height:calc(12px + var(--mi-safe-t))}
.cs-progress>div{position:absolute;bottom:0;left:0;height:12px;background:var(--mi-accent);transition:width .4s ease}
.cs-progress{background:linear-gradient(to bottom,var(--mi-bg) var(--mi-safe-t),var(--mi-line) var(--mi-safe-t))}

.cs-head{display:flex;align-items:center;padding:calc(24px + var(--mi-safe-t)) calc(28px + var(--mi-safe-r)) 0 calc(28px + var(--mi-safe-l))}
.cs-logo{display:block;line-height:0;flex:none}
.cs-logo img{display:block;height:48px;width:auto}

.cs-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;
  padding:32px 24px calc(96px + var(--mi-safe-b));outline:none;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.cs-stage:focus,.cs-stage:focus-visible{outline:none}
.cs-q{width:100%;max-width:720px;margin:auto 0}

.cs-enter-down{animation:cs-down .45s cubic-bezier(.2,.8,.2,1) both}
.cs-enter-up{animation:cs-up .45s cubic-bezier(.2,.8,.2,1) both}
@keyframes cs-down{from{opacity:0;transform:translateY(36px)}to{opacity:1;transform:none}}
@keyframes cs-up{from{opacity:0;transform:translateY(-36px)}to{opacity:1;transform:none}}

/* Background art: one huge icon per screen, centered, at 5% opacity */
.cs-art{position:absolute;z-index:0;pointer-events:none;color:var(--mi-accent);opacity:.05;
  top:50%;left:50%;width:min(78vmin,760px);height:min(78vmin,760px);transform:translate(-50%,-50%);
  animation:cs-art-in .7s cubic-bezier(.2,.8,.2,1) both}
.cs-art svg{width:100%;height:100%;stroke-width:1}
@keyframes cs-art-in{from{opacity:0;transform:translate(-50%,-50%) scale(.94) rotate(-4deg)}to{opacity:.05;transform:translate(-50%,-50%)}}

.cs-title{font-family:var(--mi-display);font-weight:var(--cs-weight-medium);font-size:var(--cs-size-heading);line-height:1.2;margin:0 0 10px;overflow-wrap:anywhere}
.cs-title.is-hero{font-size:var(--cs-size-display-s)}
.cs-req{color:var(--mi-accent)}
.cs-desc{color:var(--mi-muted);font-size:var(--cs-size-xl);line-height:1.5;margin:0 0 24px;max-width:62ch}
.cs-input{margin-top:8px}

/* Text inputs: override host-site styles; never below 16px (prevents iOS zoom) */
.cs-root .cs-line,.cs-root .cs-area{-webkit-appearance:none;appearance:none;width:100%;font-family:inherit;color:var(--mi-ink);
  border:0 !important;border-bottom:2px solid var(--mi-line) !important;border-radius:var(--cs-radius-interactive) !important;box-shadow:none !important;
  outline:none !important;background:transparent !important;margin:0;padding:8px 0;transition:border-color .2s}
.cs-root .cs-line:focus,.cs-root .cs-area:focus{border-bottom-color:var(--mi-accent) !important}
.cs-root .cs-line[aria-invalid],.cs-root .cs-area[aria-invalid]{border-bottom-color:var(--mi-err) !important}
.cs-line{font-size:var(--cs-size-3xl)}
.cs-line[type=date]{min-height:48px;color-scheme:light;font-size:var(--cs-size-2xl)}
.cs-area{font-size:var(--cs-size-2xl);line-height:1.5;resize:vertical;min-height:120px}
.cs-line::placeholder,.cs-area::placeholder{color:var(--cs-oxblood-a45)}

.cs-fields{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.cs-field span{display:block;font-size:var(--cs-size-sm);color:var(--mi-muted);margin-bottom:2px}

.cs-choices{display:flex;flex-direction:column;gap:8px;max-width:560px}
.cs-choices.cs-row{flex-direction:row;flex-wrap:wrap;max-width:none}
.cs-choice{display:flex;align-items:center;gap:12px;min-height:48px;text-align:left;font:inherit;font-size:var(--cs-size-xl);color:var(--mi-ink);
  background:var(--mi-chip);border:1px solid var(--mi-line);border-radius:var(--cs-radius-interactive);padding:10px 14px;cursor:pointer;
  transition:background .15s,border-color .15s,transform .1s}
.cs-row .cs-choice{min-width:140px}
.cs-choice:active{transform:scale(.99)}
.cs-choice.is-on{background:var(--mi-chip-on);border-color:var(--mi-accent);box-shadow:inset 0 0 0 1px var(--mi-accent)}
.cs-choice kbd{flex:none;display:inline-grid;place-items:center;width:24px;height:24px;font:600 12px/1 var(--mi-font);
  border:1px solid var(--mi-line);border-radius:var(--cs-radius-interactive);background:var(--mi-bg);color:var(--mi-muted)}
.cs-choice.is-on kbd{background:var(--mi-accent);border-color:var(--mi-accent);color:var(--mi-accent-ink)}
.cs-choice-text{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
.cs-choice-text small{font-size:var(--cs-size-sm);color:var(--mi-muted)}
.cs-check{color:var(--mi-accent);font-weight:var(--cs-weight-bold)}

.cs-matrix{display:flex;flex-direction:column;gap:10px}
.cs-mrow{display:grid;grid-template-columns:minmax(180px,1fr) auto;gap:12px;align-items:center}
.cs-mlabel{font-size:var(--cs-size-base)}
.cs-seg{display:inline-grid;grid-template-columns:repeat(4,auto);border:1px solid var(--mi-line);border-radius:var(--cs-radius-interactive);overflow:hidden}
.cs-seg button{font:inherit;font-size:var(--cs-size-xs);min-height:36px;padding:8px 12px;border:0;border-right:1px solid var(--mi-line);background:var(--mi-chip);color:var(--mi-ink);cursor:pointer}
.cs-seg button:last-child{border-right:0}
.cs-seg button.is-on{background:var(--mi-accent);color:var(--mi-accent-ink)}

.cs-drop{display:flex;flex-direction:column;align-items:center;gap:6px;padding:36px 20px;border:2px dashed var(--mi-line);border-radius:var(--cs-radius-interactive);
  background:var(--mi-chip);cursor:pointer;text-align:center}
.cs-drop input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.cs-drop small{color:var(--mi-muted)}
.cs-drop-icon{font-size:var(--cs-size-3xl);color:var(--mi-accent)}
.cs-files{list-style:none;padding:0;margin:12px 0 0;display:flex;flex-direction:column;gap:6px}
.cs-files li{position:relative;overflow:hidden;display:flex;gap:10px;align-items:center;min-height:44px;padding:6px 6px 6px 12px;background:var(--mi-chip);border-radius:var(--cs-radius-interactive);font-size:var(--cs-size-md)}
.cs-files li.is-error{background:var(--cs-bad-fill)}
.cs-files li.is-error small{color:var(--mi-err)}
.cs-fname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-files li small{color:var(--mi-muted);flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-x{flex:none;width:36px;height:36px;border:0;background:none;font-size:var(--cs-size-2xl);cursor:pointer;color:var(--mi-muted)}
.cs-retry{flex:none;border:1px solid var(--mi-err);background:transparent;color:var(--mi-err);border-radius:var(--cs-radius-interactive);font:inherit;font-size:var(--cs-size-xs);padding:4px 10px;cursor:pointer}
.cs-fbar{position:absolute;left:0;bottom:0;height:3px;background:var(--mi-accent);transition:width .2s}

.cs-actions{display:flex;align-items:center;gap:14px;margin-top:28px;flex-wrap:wrap}
.cs-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;font:inherit;font-weight:var(--cs-weight-bold);font-size:var(--cs-size-xl);padding:10px 20px;
  border-radius:var(--cs-radius-interactive);border:0;background:var(--mi-accent);color:var(--mi-accent-ink);cursor:pointer;text-decoration:none;transition:filter .15s}
.cs-btn:disabled{opacity:.6;cursor:progress}
.cs-btn.is-ghost{background:transparent;color:var(--mi-ink);border:1px solid var(--mi-line)}
.cs-hint{font-size:var(--cs-size-xs);color:var(--mi-muted)}
.cs-error{margin-top:14px;display:inline-block;background:var(--cs-bad-fill);color:var(--mi-err);font-size:var(--cs-size-sm);padding:6px 10px;border-radius:var(--cs-radius-interactive)}
.cs-links{display:flex;gap:16px;margin-top:6px}
.cs-link{font-size:var(--cs-size-sm);color:var(--mi-accent)}
.cs-badge{display:inline-block;font-size:var(--cs-size-xs);text-transform:uppercase;letter-spacing:.06em;color:var(--mi-accent);margin-bottom:12px}

.cs-foot{position:absolute;z-index:1;bottom:calc(20px + var(--mi-safe-b));left:calc(28px + var(--mi-safe-l));right:calc(28px + var(--mi-safe-r));
  display:flex;justify-content:space-between;align-items:center;gap:12px}
.cs-reset{border:0;background:none;font:inherit;font-size:var(--cs-size-xs);color:var(--mi-muted);cursor:pointer;text-decoration:underline;padding:8px 0}
.cs-nav{display:flex;border-radius:var(--cs-radius-interactive);overflow:hidden;flex:none}
.cs-nav button{width:44px;height:40px;border:0;background:var(--mi-accent);color:var(--mi-accent-ink);cursor:pointer;font-size:var(--cs-size-xl);line-height:1}
.cs-nav button+button{border-left:1px solid rgba(255,255,255,.3)}
.cs-nav button:disabled{opacity:.4;cursor:default}

.cs-hp{position:absolute;left:-10000px;top:auto;width:1px;height:1px;opacity:0;pointer-events:none}
.cs-root button:focus-visible,.cs-root a:focus-visible,.cs-drop:focus-within{outline:2px solid var(--mi-accent);outline-offset:2px}

/* Hover only where hover exists (avoids sticky hover on touch) */
@media (hover:hover){
  .cs-choice:hover{background:var(--mi-chip-on)}
  .cs-btn:hover{filter:brightness(1.08)}
  .cs-drop:hover{border-color:var(--mi-accent)}
  .cs-seg button:not(.is-on):hover{background:var(--mi-chip-on)}
}
/* Letter shortcuts mean nothing on touch */
@media (pointer:coarse){ .cs-choice kbd{display:none} }

/* ── Phones ── */
@media (max-width:640px){
  .cs-head{padding:calc(20px + var(--mi-safe-t)) calc(18px + var(--mi-safe-r)) 0 calc(18px + var(--mi-safe-l))}
  .cs-logo img{height:40px}
  .cs-stage{align-items:flex-start;padding:7vh calc(20px + var(--mi-safe-r)) calc(104px + var(--mi-safe-b)) calc(20px + var(--mi-safe-l))}
  .cs-title{font-size:var(--cs-size-subheading)}
  .cs-title.is-hero{font-size:clamp(30px,9vw,40px)} /* tokens:allow mobile-first intake title */
  .cs-desc{font-size:var(--cs-size-base);margin-bottom:18px}
  .cs-line{font-size:var(--cs-size-3xl)}
  .cs-area{font-size:var(--cs-size-xl);min-height:140px}
  .cs-fields{grid-template-columns:1fr;gap:18px}
  .cs-choices{max-width:none}
  .cs-choice{font-size:var(--cs-size-base);min-height:52px;padding:12px 14px}
  .cs-row .cs-choice{min-width:0;flex:1 1 0;justify-content:center}
  .cs-mrow{grid-template-columns:1fr;gap:6px;padding-bottom:6px}
  .cs-mlabel{font-size:var(--cs-size-md);font-weight:var(--cs-weight-medium)}
  .cs-seg{display:grid;grid-template-columns:repeat(4,1fr);width:100%}
  .cs-seg button{min-height:44px;padding:8px 2px;font-size:var(--cs-size-2xs)}
  .cs-drop{padding:28px 16px}
  .cs-actions{margin-top:22px}
  .cs-actions .cs-btn{min-height:50px;padding:12px 24px}
  .cs-foot{left:0;right:0;bottom:0;z-index:2;padding:22px calc(16px + var(--mi-safe-r)) calc(12px + var(--mi-safe-b)) calc(16px + var(--mi-safe-l));
    background:linear-gradient(to bottom,transparent,var(--mi-bg) 18px)}
  .cs-foot-email{display:none}
  .cs-art{width:92vw;height:92vw}
}
/* On-screen keyboard open: give the field the room, hide chrome that would float over the keys */
.cs-root.is-kb .cs-foot{display:none}
.cs-root.is-kb .cs-stage{padding-top:3vh;padding-bottom:24px}
.cs-root.is-kb .cs-art{display:none}

@media (prefers-reduced-motion:reduce){
  .cs-enter-down,.cs-enter-up,.cs-art{animation:none}
  .cs-progress>div,.cs-fbar{transition:none}
}
`}</style>
  );
}
