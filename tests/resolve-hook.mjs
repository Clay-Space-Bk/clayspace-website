import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = new URL("../src/", import.meta.url);

export async function resolve(specifier, context, next) {
    let spec = specifier;
    if (spec.startsWith("@/")) spec = new URL(spec.slice(2), SRC).href;
    const relative = spec.startsWith(".") || spec.startsWith("file:");
    if (relative && !/\.[cm]?[jt]sx?$|\.json$/.test(spec)) {
        const base = new URL(spec, context.parentURL ?? pathToFileURL(process.cwd() + "/")).href;
        for (const ext of [".ts", ".tsx", "/index.ts"]) {
            if (existsSync(fileURLToPath(base + ext))) return next(base + ext, context);
        }
    }
    let out;
    try {
        out = await next(spec, context);
    } catch (e) {
        // Packages without an exports map, such as `next/server` → next/server.js.
        if (e?.code !== "ERR_MODULE_NOT_FOUND" || relative || spec.endsWith(".js")) throw e;
        out = await next(`${spec}.js`, context);
    }
    return out.url.endsWith(".json") ? { ...out, importAttributes: { type: "json" } } : out;
}

export async function load(url, context, next) {
    return url.endsWith(".ts") ? next(url, { ...context, format: "module-typescript" }) : next(url, context);
}
