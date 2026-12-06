"use client";
import { useEffect, useRef } from "react";
import { newsletter, sawyerEmbeds, sawyerUrl, SawyerEmbedKey } from "@/lib/integrations";

/* Third-party widgets, mounted the way each provider's own snippet expects.
   Every one has a plain link fallback, so a blocked script still leaves the
   visitor a way through. */

/** Inject a provider script inside `host`, once. */
function useScript(host: React.RefObject<HTMLDivElement | null>, src: string, attrs: Record<string, string>) {
    useEffect(() => {
        const el = host.current;
        if (!el || el.querySelector(`script[src="${src}"]`)) return;
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
        el.appendChild(s);
    }, [host, src, attrs]);
}

const fallbackStyle: React.CSSProperties = { fontSize: "var(--cs-size-sm)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", margin: "12px 0 0" };

/** A live Sawyer schedule with booking built in. */
export function SawyerSchedule({ widget }: { widget: SawyerEmbedKey }) {
    const host = useRef<HTMLDivElement>(null);
    const id = sawyerEmbeds[widget];
    useScript(host, sawyerUrl.embedScript(widget), {
        type: "application/javascript",
        "data-sawyertools": "sawyertools",
        id: `SA_${id}`,
    });
    return (
        <div className="cs-embed cs-embed-sawyer">
            <div ref={host} />
            <p style={fallbackStyle}>
                Schedule not loading? <a href={sawyerUrl.storefront()} target="_blank" rel="noopener">Book on Sawyer</a>.
            </p>
        </div>
    );
}

/** The studio's EmailOctopus sign-up form. */
export function NewsletterForm() {
    const host = useRef<HTMLDivElement>(null);
    useScript(host, newsletter.script(), { "data-form": newsletter.formId });
    return (
        <div className="cs-embed cs-embed-newsletter">
            <div ref={host} />
            <noscript><a href={newsletter.hostedUrl()}>Join the mailing list</a></noscript>
        </div>
    );
}
