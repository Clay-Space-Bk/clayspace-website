/* --------------------------------------------------------------------------
   Reading published copy inside a (client) component. The page passes
   `copy` — only the values Studio ONE published (pageCopy in copy.ts) — and
   the component keeps today's text inline as the fallback:

       const t = slotText(copy);
       <h1>{t("hero.title", "Meet the Team")}</h1>

   Client-safe: no server imports. The slots and their fallbacks are
   catalogued in slots.ts.
   -------------------------------------------------------------------------- */

import { Fragment } from "react";

export type PageCopy = Record<string, string> | undefined;

export const slotText = (copy: PageCopy) => (key: string, fallback: string): string => {
    const v = copy?.[key];
    return typeof v === "string" && v.trim() ? v : fallback;
};

/** "\n"-separated text as lines joined by <br />, each line but the last followed by a space. */
export const Lines = ({ text }: { text: string }) => {
    const lines = text.split("\n");
    return <>{lines.map((line, i) => (
        <Fragment key={i}>{i > 0 && <br />}{i < lines.length - 1 ? `${line} ` : line}</Fragment>
    ))}</>;
};
