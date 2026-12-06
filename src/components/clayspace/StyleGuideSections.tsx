"use client";
import { useState } from "react";
import { deref as derefIn, type Token, type TokenSource } from "@/lib/design/tokens";

/* The design system rendered from a token source. /style-guide passes the
   package as installed; designer mode passes the working copy it is editing.
   Every swatch and specimen is drawn with var(--cs-*), so edits applied to
   <html> show here and on every other page at once. */

const v = (name: string) => `var(--cs-${name})`;

const INK = v("oxblood");
const MUTED = v("oxblood-a60");
const RULE = v("oxblood-a18");
const wrap: React.CSSProperties = { maxWidth: 1080 };
const sec = (bg = v("cream")): React.CSSProperties => ({ padding: "56px 48px 56px clamp(24px, 14vw, 140px)", background: bg, borderTop: `1px solid ${RULE}` });
const eyebrow: React.CSSProperties = { color: v("orange"), fontSize: v("size-2xs"), fontWeight: v("weight-bold"), letterSpacing: v("track-label"), textTransform: "uppercase", margin: "0 0 10px" };
const h2: React.CSSProperties = { fontSize: v("size-heading"), fontWeight: v("weight-bold"), letterSpacing: "-.02em", margin: "0 0 24px", color: INK };
const note: React.CSSProperties = { color: MUTED, fontSize: v("size-2xs"), marginTop: 3, lineHeight: 1.4 };
const code: React.CSSProperties = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: v("size-2xs"), color: INK };
const grid = (min: number): React.CSSProperties => ({ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 18 });

const GROUP_TITLES: Record<string, string> = {
    primary: "Primary", muted: "Muted — program cards", accent: "Accents", ground: "Grounds", support: "Support",
};

function Swatch({ src, name, token }: { src: TokenSource; name: string; token: Token }) {
    const value = derefIn(src, token.value);
    return (
        <div style={{ borderRadius: v("radius-card"), overflow: "hidden", border: `1px solid ${RULE}`, background: v("form-fill") }}>
            <div style={{ height: 84, background: v(name) }} />
            <div style={{ padding: "12px 14px 14px" }}>
                <div style={{ fontWeight: v("weight-bold"), fontSize: v("size-sm"), color: INK }}>{name}</div>
                <div style={code}>--cs-{name} · {value}</div>
                {token.use && <div style={note}>{token.use}</div>}
            </div>
        </div>
    );
}

export function StyleGuideIntro() {
    return (
        <section style={{ ...sec(v("oxblood")), paddingTop: 150, borderTop: "none" }}>
            <div style={wrap}>
                <p style={{ ...eyebrow, color: v("apricot") }}>Design system</p>
                <h1 style={{ fontSize: v("size-display-l"), fontWeight: v("weight-bold"), letterSpacing: "-.02em", color: v("cream"), margin: "0 0 16px" }}>Clay Space tokens</h1>
                <p style={{ color: v("cream-a72"), fontSize: v("size-lg"), maxWidth: 640, margin: 0 }}>
                    Every colour, size, weight and corner on the site comes from <span style={{ ...code, color: v("cream") }}>@clayspace/tokens</span>.
                    This page reads the package directly, so it is always current. To change anything, edit
                    <span style={{ ...code, color: v("cream") }}> tokens.json</span> in clayspace-tokens, tag a release, then run
                    <span style={{ ...code, color: v("cream") }}> npm run tokens:sync -- &lt;tag&gt;</span>.
                </p>
            </div>
        </section>
    );
}

/** `plain` drops the alternating grounds and rules, for a single clean page ground. */
export default function StyleGuideSections({ src, intro = <StyleGuideIntro />, plain = false }: { src: TokenSource; intro?: React.ReactNode; plain?: boolean }) {
    const S = (bg?: string): React.CSSProperties => (plain ? { ...sec("transparent"), borderTop: "none", padding: "36px 48px 36px clamp(24px, 14vw, 140px)" } : sec(bg));
    const [checked, setChecked] = useState(true);
    const sizes = Object.entries(src.font).filter(([n]) => n.startsWith("size-"));
    const weights = Object.entries(src.font).filter(([n]) => n.startsWith("weight-"));
    const alphas = Object.entries(src.alpha).filter(([n, l]) => !n.startsWith("_") && Array.isArray(l)) as [string, number[]][];
    const pct = (a: number) => String(Math.round(a * 100)).padStart(2, "0");

    return (
        <main style={{ color: INK }}>
            {intro}
            

            {Object.entries(src.color).map(([group, tokens], i) => (
                <section key={group} style={S(i % 2 ? v("cream") : v("hero-backing"))}>
                    <div style={wrap}>
                        <p style={eyebrow}>Colour</p>
                        <h2 style={h2}>{GROUP_TITLES[group] ?? group}</h2>
                        <div style={grid(190)}>
                            {Object.entries(tokens).map(([name, t]) => <Swatch key={name} src={src} name={name} token={t} />)}
                        </div>
                    </div>
                </section>
            ))}

            <section style={S()}>
                <div style={wrap}>
                    <p style={eyebrow}>Colour</p>
                    <h2 style={h2}>Status</h2>
                    <div style={grid(190)}>
                        {Object.entries(src.semantic).map(([name, t]) => <Swatch key={name} src={src} name={name} token={t} />)}
                    </div>
                </div>
            </section>

            <section style={S(v("hero-backing"))}>
                <div style={wrap}>
                    <p style={eyebrow}>Colour</p>
                    <h2 style={h2}>Transparencies</h2>
                    {alphas.map(([base, list]) => (
                        <div key={base} style={{ marginBottom: 22 }}>
                            <div style={{ ...code, marginBottom: 8 }}>{base}</div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                                {list.map((a) => (
                                    <div key={a} style={{ width: 92, textAlign: "center" }}>
                                        <div style={{ height: 44, background: v(`${base}-a${pct(a)}`), border: `1px solid ${RULE}` }} />
                                        <div style={{ ...note, marginTop: 4 }}>-a{pct(a)}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section style={S()}>
                <div style={wrap}>
                    <p style={eyebrow}>Type</p>
                    <h2 style={h2}>Size scale</h2>
                    <p style={{ ...note, fontSize: v("size-sm"), margin: "-12px 0 24px" }}>Typeface: <span style={code}>--cs-ff</span> · {src.font.ff.value.split(",")[0].replace(/'/g, "")}</p>
                    <div style={{ display: "grid", gap: 14 }}>
                        {sizes.map(([name, t]) => (
                            <div key={name} style={{ display: "flex", flexWrap: "wrap", columnGap: 20, rowGap: 6, alignItems: "baseline", borderBottom: `1px solid ${RULE}`, paddingBottom: 14 }}>
                                <div style={{ flex: "0 0 200px" }}>
                                    <div style={code}>--cs-{name}</div>
                                    <div style={note}>{t.value}{t.use ? ` · ${t.use}` : ""}</div>
                                </div>
                                <div style={{ flex: "1 1 240px", minWidth: 0, overflowWrap: "anywhere", fontSize: v(name), fontWeight: name.startsWith("size-display") || name === "size-heading" ? v("weight-bold") : v("weight-regular"), lineHeight: 1.1, letterSpacing: "-.01em" }}>
                                    Clay Space, Greenpoint
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section style={S(v("hero-backing"))}>
                <div style={wrap}>
                    <p style={eyebrow}>Type</p>
                    <h2 style={h2}>Weights</h2>
                    <div style={grid(240)}>
                        {weights.map(([name, t]) => (
                            <div key={name}>
                                <div style={{ fontSize: v("size-3xl"), fontWeight: v(name) }}>Wheel &amp; kiln</div>
                                <div style={code}>--cs-{name} · {t.value}</div>
                                {t.use && <div style={note}>{t.use}</div>}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section style={S()}>
                <div style={wrap}>
                    <p style={eyebrow}>Shape</p>
                    <h2 style={h2}>Corners</h2>
                    <div style={grid(240)}>
                        {Object.entries(src.shape).map(([name, t]) => (
                            <div key={name}>
                                <div style={{ height: 110, background: v("peach"), borderRadius: v(name), border: `1px solid ${RULE}` }} />
                                <div style={{ ...code, marginTop: 10 }}>--cs-{name} · {t.value}</div>
                                {t.use && <div style={note}>{t.use}</div>}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section style={S(v("hero-backing"))}>
                <div style={wrap}>
                    <p style={eyebrow}>Components</p>
                    <h2 style={h2}>Built from the tokens</h2>
                    <div style={grid(260)}>
                        <div>
                            <button type="button" className="cs-btn" style={{ border: 0, padding: "14px 30px", fontWeight: v("weight-bold"), fontSize: v("size-md") }}>Primary button</button>
                            <div style={note}>.cs-btn · oxblood → orange on hover</div>
                        </div>
                        <div>
                            <a href="#" className="cs-map-btn" onClick={(e) => e.preventDefault()}>Orange button &rarr;</a>
                            <div style={note}>.cs-map-btn · orange → oxblood on hover</div>
                        </div>
                        <div style={{ background: v("peach"), borderRadius: v("radius-card"), padding: "18px 20px" }}>
                            <div style={{ fontWeight: v("weight-bold"), fontSize: v("size-lg") }}>Card</div>
                            <div style={{ ...note, fontSize: v("size-xs") }}>peach · radius-card</div>
                            <div style={{ color: v("orange"), fontWeight: v("weight-bold"), marginTop: 10 }}>$185</div>
                        </div>
                        <div>
                            <label htmlFor="sg-field" style={{ display: "block", fontWeight: v("weight-bold"), fontSize: v("size-xs"), marginBottom: 7 }}>Text field</label>
                            <input id="sg-field" placeholder="Your name" style={{ width: "100%", height: 50, padding: "0 14px", border: `1px solid ${v("oxblood-a22")}`, borderRadius: v("radius-interactive"), background: v("form-fill"), color: INK, fontSize: v("size-base"), fontFamily: "inherit", boxSizing: "border-box" }} />
                            <label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: v("size-sm"), marginTop: 12 }}>
                                <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ accentColor: v("orange") }} />
                                Keep me posted
                            </label>
                        </div>
                    </div>
                </div>
            </section>

            <section style={{ ...S(), paddingBottom: 90 }}>
                <div style={wrap}>
                    <p style={{ ...note, fontSize: v("size-xs") }}>Source: {src.meta.source}</p>
                </div>
            </section>
        </main>
    );
}
