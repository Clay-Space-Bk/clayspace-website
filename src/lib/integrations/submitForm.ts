import { formEndpoints, STUDIO_EMAIL } from "./index";

export type FormResult =
    | { ok: true; via: "endpoint" | "email" }
    | { ok: false; error: string };

/**
 * Send a site form. POSTs JSON to the form's endpoint (or the default one);
 * if neither is configured, opens the visitor's mail app with the answers
 * filled in, addressed to the studio. Either way the enquiry reaches a person.
 */
export async function submitForm(
    form: string,
    fields: Record<string, string>,
    opts: { subject: string; to?: string },
): Promise<FormResult> {
    const endpoint = formEndpoints[form] ?? formEndpoints.default;

    if (endpoint) {
        try {
            const res = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ _form: form, _subject: opts.subject, ...fields }),
            });
            if (!res.ok) return { ok: false, error: `The form service answered ${res.status}.` };
            return { ok: true, via: "endpoint" };
        } catch {
            return { ok: false, error: "We couldn't reach the form service." };
        }
    }

    const body = Object.entries(fields)
        .filter(([, v]) => v.trim())
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n");
    const to = opts.to ?? STUDIO_EMAIL;
    window.location.href =
        `mailto:${to}?subject=${encodeURIComponent(opts.subject)}&body=${encodeURIComponent(body)}`;
    return { ok: true, via: "email" };
}

/** Collect a <form>'s named fields as strings. */
export const formFields = (form: HTMLFormElement): Record<string, string> => {
    const out: Record<string, string> = {};
    new FormData(form).forEach((v, k) => {
        if (typeof v === "string") out[k] = out[k] ? `${out[k]}, ${v}` : v;
    });
    return out;
};
