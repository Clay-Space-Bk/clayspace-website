"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import { useState } from "react";
import Link from "next/link";
import { submitForm, formFields } from "@/lib/integrations/submitForm";

/* --------------------------------------------------------------------------
   A request form page — firing inquiries, commissions, Buddy Passes,
   materials approval. Same shell as the other Clay Space pages.

   Submitting goes through submitForm (src/lib/integrations): a JSON POST to
   the form's configured endpoint, or a pre-filled email to the studio when
   none is set.
   -------------------------------------------------------------------------- */

export type FieldType = "text" | "email" | "tel" | "textarea" | "select";

export interface FormField {
    name: string;
    label: string;
    type?: FieldType;
    required?: boolean;
    placeholder?: string;
    options?: string[];
    /** Full width on the two-column grid. */
    wide?: boolean;
    help?: string;
}

export interface FormStep {
    heading: string;
    body: string;
}

export interface FormData {
    kicker: string;
    title: string;
    lede: string;
    heroImg: string;
    /** What happens after they hit send. */
    steps?: FormStep[];
    notes?: string[];
    fields: FormField[];
    submitLabel: string;
    /** Where enquiries actually land. */
    email: string;
    /** Endpoint key in formEndpoints (src/lib/integrations). */
    formKey?: string;
}

const INK = "var(--cs-oxblood)";
/** Field names are human-readable (they label the emailed answers); ids can't hold spaces. */
const fid = (name: string) => "f-" + name.replace(/\s+/g, "-");
const LINE = "var(--cs-oxblood-a18)";

const sec = (bg = "var(--cs-cream)"): React.CSSProperties => ({
    padding: "64px 48px 64px clamp(24px, 14vw, 140px)",
    background: bg,
});

const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "var(--cs-size-xs)",
    fontWeight: "var(--cs-weight-bold)",
    color: INK,
    marginBottom: 6,
};

const controlStyle: React.CSSProperties = {
    width: "100%",
    border: `1px solid ${LINE}`,
    borderRadius: "var(--cs-radius-interactive)",
    background: "var(--cs-form-fill)",
    padding: "13px 14px",
    fontSize: "var(--cs-size-md)",
    fontFamily: "inherit",
    color: INK,
    outline: "none",
};

const ClayFormMain = ({ data }: { data: FormData }) => {
    const [sent, setSent] = useState<false | "endpoint" | "email">(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setBusy(true); setError(null);
        const r = await submitForm(data.formKey ?? "default", formFields(e.currentTarget),
            { subject: `${data.title} — website`, to: data.email });
        setBusy(false);
        if (r.ok) setSent(r.via); else setError(r.error);
    };

    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "var(--cs-cream)" }}>
                <section style={{
                    minHeight: "46vh", display: "flex", alignItems: "flex-end",
                    backgroundImage: `linear-gradient(var(--cs-shadow-a35), var(--cs-shadow-a55)), url(${data.heroImg})`,
                    backgroundSize: "cover", backgroundPosition: "center",
                }}>
                    <div style={{ maxWidth: 900, width: "100%", padding: "0 48px 54px clamp(24px, 14vw, 140px)" }}>
                        <span style={{ color: "var(--cs-apricot)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".12em", textTransform: "uppercase", fontSize: "var(--cs-size-3xs)" }}>
                            {data.kicker}
                        </span>
                        <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-m)", margin: ".3rem 0 0", lineHeight: 1.04, letterSpacing: "-.02em" }}>
                            {data.title}
                        </h1>
                    </div>
                </section>

                <section style={sec()}>
                    <div style={{ maxWidth: 820 }}>
                        <p style={{ fontSize: "var(--cs-size-lg)", lineHeight: 1.65, color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", margin: 0 }}>{data.lede}</p>
                    </div>
                </section>

                {data.steps && (
                    <section style={sec("var(--cs-classes-ground)")}>
                        <div style={{ maxWidth: 1000 }}>
                            <h2 style={{ fontSize: "var(--cs-size-heading)", letterSpacing: "-.02em", margin: "0 0 26px" }}>
                                How it works
                            </h2>
                            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 24 }}>
                                {data.steps.map((s, i) => (
                                    <li key={s.heading} style={{ borderTop: `2px solid ${INK}`, paddingTop: 14 }}>
                                        <span style={{ display: "block", fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", color: "var(--cs-orange)", marginBottom: 6 }}>
                                            {String(i + 1).padStart(2, "0")}
                                        </span>
                                        <h3 style={{ fontSize: "var(--cs-size-base)", margin: "0 0 6px" }}>{s.heading}</h3>
                                        <p style={{ fontSize: "var(--cs-size-sm)", lineHeight: 1.6, color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", margin: 0 }}>{s.body}</p>
                                    </li>
                                ))}
                            </ol>
                        </div>
                    </section>
                )}

                <section style={sec()}>
                    <div style={{ maxWidth: 820 }}>
                        {sent ? (
                            <div style={{ border: `1px solid ${LINE}`, borderRadius: "var(--cs-radius-card)", padding: "34px 32px", background: "var(--cs-form-fill)" }}>
                                <h2 style={{ fontSize: "var(--cs-size-3xl)", margin: "0 0 10px" }}>
                                    {sent === "email" ? "Your email is ready to send." : "Thanks — we have your request."}
                                </h2>
                                <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", lineHeight: 1.65, margin: "0 0 6px" }}>
                                    {sent === "email"
                                        ? <>We&rsquo;ve opened your mail app with your answers filled in — just press send. If nothing opened, write to </>
                                        : <>We read everything that comes in and reply by email. If it&rsquo;s urgent, write to </>}
                                    <a href={`mailto:${data.email}`} style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>{data.email}</a>.
                                </p>
                                <button onClick={() => setSent(false)} className="cs-btn" style={{ marginTop: 18, border: 0, padding: "13px 26px", fontWeight: "var(--cs-weight-bold)" }}>
                                    Send another
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={onSubmit}>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 18 }}>
                                    {data.fields.map((f) => (
                                        <div key={f.name} style={{ gridColumn: f.wide ? "1 / -1" : "auto" }}>
                                            <label style={labelStyle} htmlFor={fid(f.name)}>
                                                {f.label}{f.required && <span style={{ color: "var(--cs-orange)" }}> *</span>}
                                            </label>

                                            {f.type === "textarea" ? (
                                                <textarea id={fid(f.name)} name={f.name} required={f.required}
                                                    placeholder={f.placeholder}
                                                    style={{ ...controlStyle, minHeight: 140, resize: "vertical" }} />
                                            ) : f.type === "select" ? (
                                                <select id={fid(f.name)} name={f.name} required={f.required} style={controlStyle} defaultValue="">
                                                    <option value="" disabled>Choose one…</option>
                                                    {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                                                </select>
                                            ) : (
                                                <input id={fid(f.name)} name={f.name} type={f.type || "text"}
                                                    required={f.required} placeholder={f.placeholder} style={controlStyle} />
                                            )}

                                            {f.help && (
                                                <span style={{ display: "block", fontSize: "var(--cs-size-2xs)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", marginTop: 5 }}>{f.help}</span>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {error && (
                                    <p role="alert" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", margin: "20px 0 0" }}>
                                        {error} Please try again, or email us directly.
                                    </p>
                                )}
                                <button type="submit" disabled={busy} className="cs-btn" style={{ marginTop: 26, border: 0, padding: "15px 34px", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".02em", opacity: busy ? .6 : 1 }}>
                                    {busy ? "Sending…" : data.submitLabel}
                                </button>

                                <p style={{ fontSize: "var(--cs-size-xs)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", marginTop: 14 }}>
                                    Prefer email? Write to <a href={`mailto:${data.email}`} style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>{data.email}</a>.
                                </p>
                            </form>
                        )}
                    </div>
                </section>

                {data.notes && (
                    <section style={sec("var(--cs-classes-ground)")}>
                        <div style={{ maxWidth: 820 }}>
                            <h2 style={{ fontSize: "var(--cs-size-2xl)", margin: "0 0 14px" }}>Before you send</h2>
                            <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                                {data.notes.map((n) => (
                                    <li key={n} style={{ padding: "10px 0", borderBottom: "1px solid var(--cs-oxblood-a18)", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-md)", lineHeight: 1.6 }}>
                                        {n}
                                    </li>
                                ))}
                            </ul>
                            <p style={{ marginTop: 22, fontSize: "var(--cs-size-md)" }}>
                                <Link href="/faq" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>Read the FAQ &rarr;</Link>
                            </p>
                        </div>
                    </section>
                )}
            </main>

            <ShopModernFooter />
        </>
    );
};

export default ClayFormMain;
