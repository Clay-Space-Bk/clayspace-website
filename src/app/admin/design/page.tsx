import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { marked } from "marked";
import DesignerMode, { type DocKey } from "@/components/clayspace/admin/DesignerMode";

export const metadata: Metadata = {
    title: "Clay Space — Designer mode",
    robots: { index: false, follow: false },
};

/* The docs designer mode shows are the repo's own markdown, read and rendered
   at build time, so they are exactly what GitHub shows. Links between them
   stay inside designer mode; any other relative link goes to the file on
   GitHub. */

const REPO = "https://github.com/Clay-Space-Bk/clayspace-website/blob/main/";
const DOCS: Record<DocKey, string> = {
    sitemap: "docs/SITEMAP.md",
    readme: "README.md",
    features: "docs/FEATURES.md",
    api: "docs/API.md",
};
const VIEW_FOR = Object.fromEntries(Object.entries(DOCS).map(([k, f]) => [f, k]));

function render(file: string): string {
    const html = marked.parse(fs.readFileSync(path.join(process.cwd(), file), "utf8"), { async: false });
    const dir = path.posix.dirname(file);
    return html.replace(/href="([^"#:]+)(#[^"]*)?"/g, (_, rel: string, hash = "") => {
        const target = path.posix.normalize(path.posix.join(dir, rel));
        return VIEW_FOR[target] ? `href="#view=${VIEW_FOR[target]}" data-view="${VIEW_FOR[target]}"` : `href="${REPO}${target}${hash}" target="_blank" rel="noopener"`;
    });
}

/** The token package version actually installed — what the site is built with. */
function tokensVersion(): string {
    try {
        return JSON.parse(fs.readFileSync(path.join(process.cwd(), "node_modules/@clayspace/tokens/package.json"), "utf8")).version;
    } catch {
        return "0.0.0";
    }
}

export default function Page() {
    const docs = Object.fromEntries(Object.entries(DOCS).map(([k, f]) => [k, render(f)])) as Record<DocKey, string>;
    return <DesignerMode docs={docs} version={tokensVersion()} />;
}
