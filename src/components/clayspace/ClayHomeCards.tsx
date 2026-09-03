"use client";

import Link from "next/link";

/**
 * Clay Space home — each card is a nav category with its dropdown "exposed":
 * a category title over a looping video/image, with the sub-items listed as
 * clickable links. Card 1 (Adults) uses the adult-member video.
 */

type CardItem = { label: string; href: string };
type HomeCard = {
    title: string;
    href: string;            // category landing
    media: string;           // .mp4 (video) or image path
    mediaType: "video" | "image";
    items: CardItem[];
};

const cards: HomeCard[] = [
    {
        title: "Adults",
        href: "/classes",
        media: "/assets/img/adult-member.mp4",
        mediaType: "video",
        items: [
            { label: "Semester Classes", href: "/classes" },
            { label: "TryNight & ClayDate", href: "/classes" },
            { label: "Workshops", href: "/workshops" },
            { label: "Private Lessons, Parties, Events", href: "/events" },
        ],
    },
];

const ClayHomeCards = () => {
    return (
        <section style={{ padding: "clamp(24px, 5vw, 72px)", background: "#F5F2ED" }}>
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                    gap: 24,
                    maxWidth: 1440,
                    margin: "0 auto",
                }}
            >
                {cards.map((c) => (
                    <article
                        key={c.title}
                        style={{ position: "relative", borderRadius: 18, overflow: "hidden", minHeight: 540, background: "#1F1A17", boxShadow: "0 14px 40px rgba(26,20,17,.16)" }}
                    >
                        {c.mediaType === "video" ? (
                            <video
                                autoPlay
                                muted
                                loop
                                playsInline
                                preload="metadata"
                                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                            >
                                <source src={c.media} type="video/mp4" />
                            </video>
                        ) : (
                            <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${c.media})`, backgroundSize: "cover", backgroundPosition: "center" }} />
                        )}

                        {/* scrim for text readability */}
                        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(26,20,17,.05) 0%, rgba(26,20,17,.12) 38%, rgba(26,20,17,.80) 100%)" }} />

                        <div style={{ position: "relative", minHeight: 540, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: "30px 32px" }}>
                            <Link href={c.href} className="clay-card-title" style={{ textDecoration: "none" }}>
                                <h3 style={{ color: "#fff", fontSize: "clamp(1.8rem, 3vw, 2.4rem)", margin: "0 0 16px", letterSpacing: "-.02em", lineHeight: 1.02, fontFamily: "var(--tp-ff-marcellus)" }}>
                                    {c.title}
                                </h3>
                            </Link>
                            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 9 }}>
                                {c.items.map((it) => (
                                    <li key={it.label}>
                                        <Link
                                            href={it.href}
                                            className="clay-card-link"
                                            style={{ color: "rgba(255,255,255,.92)", textDecoration: "none", fontWeight: 600, fontSize: "1.04rem", display: "inline-flex", alignItems: "center", gap: 10 }}
                                        >
                                            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--cs-orange)", flex: "none" }} />
                                            {it.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </article>
                ))}
            </div>

            <style dangerouslySetInnerHTML={{ __html: ".clay-card-link:hover{color:#F98A5B !important}.clay-card-title:hover h3{color:#F98A5B !important;transition:.2s}" }} />
        </section>
    );
};

export default ClayHomeCards;
