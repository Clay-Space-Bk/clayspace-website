/* --------------------------------------------------------------------------
   Third-party services the site hands off to. This is a static export — no
   server, no route handlers — so every integration is either a link out, an
   embed the provider hosts, or a browser POST to an endpoint that accepts one.

   Public ids live here in code. Anything that varies per deploy comes from a
   NEXT_PUBLIC_* variable, inlined at build time (see .env.example). Never put
   a secret in a NEXT_PUBLIC_* variable: it ships to every visitor.
   -------------------------------------------------------------------------- */

export * from "./sawyer";

const env = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

/** Typeform — the studio's existing forms (from the live site). */
export const typeform = {
    account: "info508420",
    forms: {
        /** Membership application — the live site's. This site uses its own
            intake (components/clayspace/membership); kept for reference. */
        membership: "dSPXP0KA",
        /** "Clay educator" — instructor / staff applications. */
        educator: "clayeducator",
    },
    /** Opens in a tab — what the live site links to. */
    url: (id: string) => `https://${typeform.account}.typeform.com/to/${id}`,
};

/** EmailOctopus — the mailing list (live site's footer and contact page). */
const NEWSLETTER_FORM = "55fe2660-6063-11f1-a08b-073f253a51e4";
export const newsletter = {
    formId: NEWSLETTER_FORM,
    script: (id: string = NEWSLETTER_FORM) => `https://eomail5.com/form/${id}.js`,
    /** Hosted sign-up page — the no-JavaScript fallback. */
    hostedUrl: (id: string = NEWSLETTER_FORM) => `https://eomail5.com/form/${id}`,
};

/**
 * Site forms with no hosted provider of their own (contact, firing inquiry,
 * commissions, buddy pass, materials approval, shop order requests). Each POSTs JSON to an
 * endpoint if one is configured (Formspree, Basin, a Make/Zapier webhook —
 * anything that accepts a cross-origin JSON POST). With none configured the
 * form opens a pre-filled email instead, so it still reaches the studio.
 */
export const formEndpoints: Record<string, string | undefined> = {
    default: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT),
    contact: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT_CONTACT),
    firing: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT_FIRING),
    commissions: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT_COMMISSIONS),
    buddyPass: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT_BUDDY_PASS),
    materials: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT_MATERIALS),
    orders: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT_ORDERS),
    membership: env(process.env.NEXT_PUBLIC_FORM_ENDPOINT_MEMBERSHIP),
};

/**
 * Membership application backend (src/components/clayspace/membership). Set
 * submitUrl to use the intake's full HTTP contract — see the header of
 * ClaySpaceMembershipIntake.tsx. Unset, applications go through the
 * "membership" form endpoint or email, like the other site forms.
 */
export const membershipIntake = {
    submitUrl: env(process.env.NEXT_PUBLIC_MEMBERSHIP_SUBMIT_URL),
    uploadUrl: env(process.env.NEXT_PUBLIC_MEMBERSHIP_UPLOAD_URL),
    draftUrl: env(process.env.NEXT_PUBLIC_MEMBERSHIP_DRAFT_URL),
    checkUrl: env(process.env.NEXT_PUBLIC_MEMBERSHIP_CHECK_URL),
};

/** Portals and account sign-in. Students and families sign in on Sawyer. */
export const portals = {
    /** Members' booking calendar / portal, if it lives outside this site. */
    member: env(process.env.NEXT_PUBLIC_MEMBER_PORTAL_URL),
    /** Outside-firing account (the firing system's own sign-up). */
    firing: env(process.env.NEXT_PUBLIC_FIRING_PORTAL_URL),
};

/**
 * Shop checkout. Classes, camps and gift cards are sold on Sawyer; this is
 * only for the cart (tools, clay, ceramics, café). Supported:
 *   - "shopify": cart permalink — https://<domain>/cart/<variant>:<qty>,...
 *     Map each site product id to its Shopify variant id in
 *     NEXT_PUBLIC_SHOPIFY_VARIANTS as JSON: {"101":"4012345678901"}.
 *   - unset: the checkout page sends the order to the studio as a request
 *     (form endpoint, or email) and nobody is charged online.
 */
const parseJson = (v?: string): Record<string, string> => {
    try { return v ? JSON.parse(v) : {}; } catch { return {}; }
};
export const checkout = {
    provider: env(process.env.NEXT_PUBLIC_CHECKOUT_PROVIDER) as "shopify" | undefined,
    shopifyDomain: env(process.env.NEXT_PUBLIC_SHOPIFY_DOMAIN),
    shopifyVariants: parseJson(process.env.NEXT_PUBLIC_SHOPIFY_VARIANTS),
};

/** Analytics — off unless configured. Plausible is cookieless (no banner needed). */
export const analytics = {
    plausibleDomain: env(process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN),
    ga4Id: env(process.env.NEXT_PUBLIC_GA4_ID),
};

/** The studio's inbox — the fallback for anything not configured. */
export const STUDIO_EMAIL = "info@clayspacebk.com";

/**
 * The studio's phone line. Unset until a real number exists: the contact page
 * hides the phone row while this is undefined. Set it here (or via
 * NEXT_PUBLIC_STUDIO_PHONE) and add `telephone` to structured-data.ts.
 */
export const STUDIO_PHONE: string | undefined = env(process.env.NEXT_PUBLIC_STUDIO_PHONE);
