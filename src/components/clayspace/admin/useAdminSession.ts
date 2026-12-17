"use client";
import { useEffect, useState } from "react";

/* Who is signed in to the admin gate, from GET /admin/session/ (answered by
   src/proxy.ts from the verified session cookie). Display only — the
   endpoints never take a name from the browser, and the proxy checks
   permissions itself; `perms` here only decides what to offer. Null until it answers, and
   stays null where there is no proxy (a static export). */

export type AdminSession = { username: string; named: boolean; perms: string[]; github: string | null };

export function useAdminSession(): AdminSession | null {
    const [session, setSession] = useState<AdminSession | null>(null);
    useEffect(() => {
        let live = true;
        fetch("/admin/session/", { cache: "no-store", credentials: "same-origin" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => { if (live && d && typeof d.username === "string") setSession({ username: d.username, named: !!d.named, perms: Array.isArray(d.perms) ? d.perms.filter((p: unknown) => typeof p === "string") : [], github: typeof d.github === "string" ? d.github : null }); })
            .catch(() => { /* no proxy here: nothing to show */ });
        return () => { live = false; };
    }, []);
    return session;
}
