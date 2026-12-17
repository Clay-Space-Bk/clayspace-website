/* --------------------------------------------------------------------------
   Built-in team — moved here from TeamMain.tsx and AboutMain.tsx. This is the
   fallback list; a published snapshot's `team` replaces it.

   Contract v1.1 carries a person's group and pronouns, and the fallback
   snapshot sets both from this list (so an import into Studio ONE carries them).
   A snapshot without them still works: teamMetaFor() below supplies them
   from TEAM_META — by person `id`, else by name and role, else by a name only
   one built-in person has (Studio ONE's ids are UUIDs, not these slugs). A
   person matched by none, with no group, renders in a trailing "Team" group
   with no pronouns.
   -------------------------------------------------------------------------- */

import { navSlug } from "@/components/clayspace/navData";
import type { ContentPerson } from "../types";

/** Group headings on /team, in page order. The first is also /about#team. */
export const TEAM_GROUPS = [
    "Admin Team",
    "Instructors",
    "Specialty Instructors · TryNights & Private Lessons",
    "Tech Team",
    "Support Staff · Clay Ops, Monitors & Assistants",
] as const;
export const TEAM_FALLBACK_GROUP = "Team";

type Row = [id: string, name: string, pronouns: string, role: string];

const groups: [group: (typeof TEAM_GROUPS)[number], people: Row[]][] = [
    ["Admin Team", [
        ["janine-sopp", "Janine Sopp", "she/her", "Founding Director, Owner"],
        ["olivia-hock", "Olivia Hock", "she/her", "Admin Assistant, Youth Coordinator, Social Media"],
        ["michael-gundlach", "Michael Gundlach", "he/him", "Studio Manager"],
        ["gabrielle-tang", "Gabrielle Tang", "she/they", "Director of Education"],
        ["liam-kelly", "Liam Kelly", "they/them", "Events Coordinator, Social Media"],
    ]],
    ["Instructors", [
        ["amanda-gayle", "Amanda Gayle", "she/her", "Youth Instructor"],
        ["atlas-thomas", "Atlas Thomas", "he/they", "Adult Instructor"],
        ["barbara-stone", "Barbara Stone", "she/her", "Adult Instructor"],
        ["dalia-tomilchiki", "Dalia Tomilchiki", "they/them", "Adult Instructor"],
        ["carmen-cespedes", "Carmen Cespedes", "she/her", "Adult Instructor"],
        ["jacob-reinstein", "Jacob Reinstein", "he/him", "Adult + Youth Instructor"],
        ["jessica-thompson-lee", "Jessica Thompson-Lee", "she/her", "Adult Instructor"],
        ["joanne-lee", "Joanne Lee", "she/her", "Adult Instructor"],
        ["johnathan-huang", "Johnathan Huang", "he/him", "Adult Instructor"],
        ["ian-privett", "Ian Privett", "he/him", "Adult + Youth Instructor"],
        ["nina-berinstein", "Nina Berinstein", "she/her", "Adult Instructor"],
        ["shauna-fahley", "Shauna Fahley", "she/her", "Adult Instructor"],
        ["minkyung-choi", "Minkyung Choi", "she/her", "Adult Instructor"],
    ]],
    ["Specialty Instructors · TryNights & Private Lessons", [
        ["hannah-groff", "Hannah Groff", "she/her", "TryNights, Private Lessons"],
        ["kat-lee", "Kat Lee", "she/her", "TryNights, Private Lessons"],
        ["maya-blair", "Maya Blair", "she/her", "Private Lessons"],
        ["nikki-brown", "Nikki Brown", "she/her", "TryNights, Private Lessons"],
        ["ryan-chang", "Ryan Chang", "he/him", "TryNights, Private Lessons"],
        ["senia-cade", "Senia Cade", "she/her", "Private Lessons"],
    ]],
    // Ian and Dalia hold a second role here, so they appear twice with separate ids.
    ["Tech Team", [
        ["caroline-vieregge", "Caroline Vieregge", "she/her", "Studio Tech"],
        ["ian-privett-tech", "Ian Privett", "he/him", "Assistant Studio Manager"],
        ["haley-kay", "Haley Kay", "she/her", "Assistant Studio Manager"],
        ["holland-meyer", "Holland Meyer", "she/her", "Studio Tech"],
        ["monty-mattison", "Monty Mattison", "he/him", "Studio Tech, Maintenance"],
        ["siri-burt", "Siri Burt", "she/her", "Studio Tech"],
        ["dalia-tomilchik-tech", "Dalia Tomilchik", "any", "Studio Tech"],
    ]],
    ["Support Staff · Clay Ops, Monitors & Assistants", [
        ["elly-cimperman", "Elly Cimperman", "she/her", "Kids' Class Assistant"],
        ["elsa-zanandrea-stern", "Elsa Zanandrea-Stern", "she/her", "Clay Operations"],
        ["emily-brodrick", "Emily Brodrick", "she/her", "Kids' Class Assistant"],
        ["ivonne-tejada", "Ivonne Tejada", "she/her", "Studio Monitor"],
        ["melina-minaya", "Melina Minaya", "she/her", "Studio Monitor"],
        ["nazuk-kochhar", "Nazuk Kochhar", "she/her", "Studio Monitor"],
        ["nicky-fuganjananon", "Nicky Fuganjananon", "she/her", "Studio Monitor"],
        ["odile-henriques", "Odile Henriques", "she/her", "Clay Operations"],
        ["peter-carmine", "Peter Carmine", "he/him", "Studio Monitor"],
        ["sahiba-johar", "Sahiba Johar", "she/her", "Clay Operations"],
        ["seyeon-k-seon", "Seyeon K Seon", "she/her", "Clay Operations"],
        ["spinks", "Spinks", "she/her", "Studio Monitor"],
    ]],
];

/** Code-side presentation for each built-in person, keyed by id. */
export const TEAM_META: Record<string, { group: string; pronouns: string }> = Object.fromEntries(
    groups.flatMap(([group, people]) => people.map(([id, , pronouns]) => [id, { group, pronouns }])),
);

type Meta = { group: string; pronouns: string };
const builtinRows = groups.flatMap(([group, people]) => people.map(([id, name, pronouns, role]) => ({ id, name, role, meta: { group, pronouns } })));

/** A person's code-side group and pronouns: by id, else name + role, else a name no other built-in person has. */
export function teamMetaFor(p: Pick<ContentPerson, "id" | "name" | "role">): Meta | undefined {
    if (Object.hasOwn(TEAM_META, p.id)) return TEAM_META[p.id];
    const name = navSlug(p.name);
    if (!name) return undefined;
    const sameName = builtinRows.filter((r) => navSlug(r.name) === name);
    const exact = sameName.filter((r) => navSlug(r.role) === navSlug(p.role));
    if (exact.length === 1) return exact[0].meta;
    return sameName.length === 1 ? sameName[0].meta : undefined;
}

export const builtinTeam: ContentPerson[] = groups
    .flatMap(([group, people]) => people.map((row) => [group, row] as const))
    .map(([group, [id, name, pronouns, role]], i) => ({ id, name, role, order: (i + 1) * 10, group, pronouns }));
