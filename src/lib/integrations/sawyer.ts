/* --------------------------------------------------------------------------
   Sawyer — bookings and payments for classes, camps, TryDays, TryNight,
   private lessons, parties and gift cards.

   The ids live in sawyer.json, shared with scripts/sawyer/.
   Everything here is PUBLIC: storefront URLs and embed widget ids, taken from
   the studio's live site (clayspacebk.com) as of December 2026. Nothing secret
   belongs in this file — it ships to the browser. Server-side API access
   (anything needing a key) lives in scripts/sawyer/, never in src/.

   The browser side works two ways, both how the live site already does it:
     - links that open a Sawyer schedule, appointment, party or gift-card page
     - Sawyer's own embed widgets (a script that renders the schedule inline)
   -------------------------------------------------------------------------- */

import ids from "./sawyer.json";

export const SAWYER_PROVIDER = ids.provider;
const BASE = `https://www.hisawyer.com/${SAWYER_PROVIDER}/schedules`;

/**
 * Embed widget ids. Each renders a live schedule with booking built in.
 *   adultClasses — adult semester classes (live /adult-class-register)
 *   clayCamp     — kids summer Clay Camp
 *   tryDays      — kids TryDays and one-off workshops (live /clay-days)
 */
export const sawyerEmbeds = ids.embeds;
export type SawyerEmbedKey = keyof typeof sawyerEmbeds;

/**
 * Bookable appointments (TryNight, kids private lessons). The live page links
 * one kids appointment per group size; the head-count mapping of the numbered
 * keys is read from its layout — confirm in Sawyer.
 */
export const sawyerAppointments = ids.appointments;
export type SawyerAppointmentKey = keyof typeof sawyerAppointments;

/** Party / private event request forms (adult private event; kids handbuilding, wheel, Paint a Pot). */
export const sawyerParties = ids.parties;
export type SawyerPartyKey = keyof typeof sawyerParties;

export const sawyerUrl = {
    /** The studio's whole Sawyer storefront — every schedule, plus account sign-in. */
    storefront: () => BASE,
    giftCards: () => `${BASE}/gift_cards`,
    appointment: (key: SawyerAppointmentKey) => {
        const a = sawyerAppointments[key];
        return `${BASE}/appointments/${a.id}/?access=${a.access}`;
    },
    party: (key: SawyerPartyKey) => `${BASE}/parties/${sawyerParties[key]}`,
    /** The widget's own script. Also opens standalone in a tab as a fallback. */
    embedScript: (key: SawyerEmbedKey) => `https://www.hisawyer.com/embed/${sawyerEmbeds[key]}.js`,
};
