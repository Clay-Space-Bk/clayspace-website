"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import Link from "next/link";

// Studio rules & policies — the long-form house rules every member and student
// agrees to. Each rule says who it applies to; the index at the top jumps to it.

type Who = "Students" | "Members" | "Members & students";

interface Rule { id: string; title: string; who: Who; paras: string[]; link?: { label: string; href: string }; }
interface Group { title: string; rules: Rule[]; }

const groups: Group[] = [
    {
        title: "Studio access",
        rules: [
            { id: "open-studio", title: "Open studio hours", who: "Students", paras: [
                "The student entrance is at 275 Calyer St — please don't use the members' entrance. Open studio hours for students are 10am–10pm Monday to Saturday and 10am–9pm on Sunday.",
                "Check in and out during open studio hours, and confirm you've cleaned your workspace when you sign out. During open studio you may use the common areas and the classrooms by booking bench time on the online calendar in the student portal. Students may not use the members' space.",
            ]},
            { id: "bench-time", title: "Student bench time", who: "Students", paras: [
                "Every registered student gets 3 hours of bench time a week. Book the work area you plan to use, and cancel the booking if you decide not to come.",
                "Want more than 3 hours? An Unlimited Bench Time Card from the shop gives you as much time as you like during open studio hours. You still book your sessions, but you can skip the bench-time sign-in chart at the front desk.",
            ]},
            { id: "spaces", title: "Studio spaces & use", who: "Members & students", paras: [
                "Members may use the classrooms, but please be considerate of students, who have priority in those rooms during open studio hours. Book every space through the calendars in the student and member portals.",
            ]},
            { id: "guests", title: "Guests", who: "Members", paras: [
                "Only members, not students, may bring guests: $35 for a half-day pass or $50 for a full day, after filling out the Buddy Pass Request Form. Members are responsible for their guests' conduct, and guests may not be in the space without them. A guest who wants work fired pays the outside firing rate.",
            ], link: { label: "Buddy Pass Request Form", href: "/buddy-pass" } },
            { id: "kids", title: "Kids", who: "Members", paras: [
                "Only members, not students, may occasionally bring their children while they work — no more than 2 hours at a time, and no more than once a week. Parents supervise their children at all times; this is a professional, shared studio.",
                "Children may work with small amounts of clay. Anything they want fired goes through the parent's firing account, the same way as the parent's work, and the parent must make sure it's safe to fire.",
            ]},
        ],
    },
    {
        title: "Classes",
        rules: [
            { id: "cancellation", title: "Class cancellation", who: "Students", paras: [
                "Registered for the wrong class? Email us to be transferred — don't double-book, or you'll be charged a 3% change-of-registration fee.",
                "For a full refund minus a $50 processing fee, cancel in writing at least 10 days before your first class. Within a week of the first class, we refund 50% of the class fee. Once the session begins there are no refunds, and tuition can't be moved to another semester. On the payment plan, you're responsible for the full semester.",
                "Send cancellation requests to info@clayspacebk.com.",
            ]},
            { id: "missed-class", title: "Missed classes", who: "Students", paras: [
                "We offer up to 3 makeups a semester, used within that semester. To make up a class, arrive on time at a comparable class and wait to see if there's a free spot. If there is, ask the instructor — it's their call. Makeups can't be guaranteed, and missed classes aren't refunded.",
                "If you can't fit in a makeup, you can have an extra 3 hours of bench time instead. Email info@clayspacebk.com with your class details to arrange it — but please don't ask us to set up a makeup for you.",
            ]},
            { id: "we-may-cancel", title: "We may cancel", who: "Students", paras: [
                "If a class doesn't fill, we may cancel it and move you to another class, apply your tuition to another class or semester, or give you a full refund.",
            ]},
            { id: "deadlines", title: "Firing deadlines", who: "Students", paras: [
                "Every student — including those continuing next semester — must submit work before the firing deadlines on the semester calendar.",
            ]},
        ],
    },
    {
        title: "Working in the studio",
        rules: [
            { id: "cleaning", title: "Cleaning", who: "Members & students", paras: [
                "A clean studio is a healthy studio, and cleaning is mandatory for everyone. Clay dust affects all of our health, so keep it front of mind.",
                "When you finish, clean your wheel, wheel basin, stool, the floor around your wheel, your bucket and your tools. Put reusable plastic and newspaper back where they belong, or dispose of them properly.",
                "After using the slab roller, extruder, glaze buckets, glaze table, handbuilding table or any other shared area, clean it fully and put back every tool, glaze, oxide and banding wheel.",
                "Wedge all your clay and return it to the right bucket before you leave, then wipe down the wedging table. Where you can, move work off the bat onto a ware board to dry, and keep work in progress on your own shelf or the overflow shelves. Damp-wipe every surface with a clean sponge, and rinse the sponge before putting it back.",
            ]},
            { id: "dust", title: "Dust & sanding", who: "Members & students", paras: [
                "No dry scraping or sanding in the studio — it creates hazardous dust. Wet sanding is encouraged. Any dry sanding needs the studio manager's approval case by case, and is done wearing a mask in the spray booth or outside.",
                "Our floor is smooth: sweep trimmings gently so you don't raise dust, or clean up with a wet sponge. Never walk away from your area without cleaning every surface.",
                "Students must finish cleaning by closing time — 10pm Monday to Saturday, 9pm on Sunday — and be ready to leave when open studio ends. As the old pottery saying goes, leave 15 minutes to clean.",
            ]},
            { id: "equipment", title: "Equipment training", who: "Members & students", paras: [
                "If you haven't been trained on a piece of equipment, don't use it. Members, ask staff for training; students, ask your teacher. That includes the extruder, slab roller and spray booth. If you break equipment you weren't trained on, you're liable for the damage.",
                "Move glaze buckets carefully. A reckless spill may mean paying to replace the glaze, and if poor glaze application damages a kiln shelf or causes excessive labour, you'll cover the cost of the shelf.",
            ]},
            { id: "materials", title: "Outside clay & glazes", who: "Members & students", paras: [
                "Any clay or glaze from outside the studio must be approved before you use it — fill out the materials form and wait for confirmation. This keeps our space and kilns safe.",
            ], link: { label: "Outside materials form", href: "/materials-approval" } },
            { id: "firing-system", title: "Firing system", who: "Members & students", paras: [
                "To fire work or buy from the shop, you'll need a firing account, separate from your class or membership account. The sign-up QR code is in the glaze room and inside the portals. Keep your card up to date — you can change it any time by logging in.",
            ]},
        ],
    },
    {
        title: "Community",
        rules: [
            { id: "property", title: "Personal property", who: "Members & students", paras: [
                "Don't use anyone else's tools without asking them directly, and don't touch anything on a member's or class shelf that isn't yours. If you break something, leave a note with your contact details.",
                "Keep jewellery and other valuables out of your apron pockets and don't leave them at the studio. We're not responsible for lost or stolen items.",
            ]},
            { id: "consideration", title: "Consideration of others", who: "Members & students", paras: [
                "We put community at the centre, so please be considerate of the people around you. Don't take up more space than you need, especially when it's busy. Camaraderie is welcome, but keep conversation and phone calls quiet, and don't interrupt someone wearing headphones unless you must.",
                "Sharing knowledge is part of the culture here — but ask before offering advice. And if you see something egregious, say something: we're all caretakers of this space. Questions about a policy, a technique or a piece of equipment go to staff first.",
            ]},
            { id: "respect", title: "Treat everyone with respect", who: "Members & students", paras: [
                "Don't discriminate. Read and follow the Clay Space Community Agreements, and email info@clayspacebk.com if you experience anything that doesn't align with them.",
            ]},
            { id: "food", title: "Food & drinks", who: "Members & students", paras: [
                "Bring your own refreshments, and take them and their packaging home with you. No food or food-stained packaging in the studio trash or dumpster — it attracts critters. The fridge is mainly for staff; don't leave food in it overnight, as forgotten food is thrown out.",
            ]},
            { id: "smoking", title: "No smoking", who: "Members & students", paras: [
                "The building is non-smoking, including the sidewalks outside and the loading dock. If you need to smoke, go to the courtyard side of the building near the security desk.",
            ]},
        ],
    },
    {
        title: "Your work",
        rules: [
            { id: "pick-up", title: "Pick-up", who: "Members & students", paras: [
                "Students: bisqueware stays available for pick-up and glazing for one month after the new semester starts. Glazed work then stays on the pick-up shelf for two months. Anything left past those dates — or in the hospital for more than two months — is donated or thrown out.",
                "Members: you have one month to collect bisqueware. Unclaimed pieces move to deeper storage and are donated or thrown out after two months. Glazed work is donated or thrown out after two months.",
            ]},
        ],
    },
    {
        title: "Health",
        rules: [
            { id: "health", title: "Health & air quality", who: "Members & students", paras: [
                "Stay home when you're sick — keeping everyone safe is a community effort. Clay Space is mask-optional, and we fully support anyone who chooses to stay masked. We follow state and local health guidance and will adjust if it changes.",
                "Two HVAC systems with MERV-13 filters heat, cool and exchange the air with fresh air several times an hour. Windows run the length of the studio on both sides, and the front and back entrances can be opened for extra airflow.",
            ]},
        ],
    },
];

const pad = "0 48px 0 clamp(24px, 14vw, 140px)";

const RulesMain = () => (
    <>
        <CartOffcanvas />
        <SearchArea />
        <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

        <main style={{ background: "var(--cs-cream)" }}>
            <section style={{ minHeight: "46vh", display: "flex", alignItems: "flex-end",
                backgroundImage: "linear-gradient(var(--cs-shadow-a30), var(--cs-shadow-a55)), url(/assets/img/clayspace/studio/studio-wedging-station.jpg)",
                backgroundSize: "cover", backgroundPosition: "center" }}>
                <div style={{ maxWidth: 900, width: "100%", padding: "0 48px 56px clamp(24px, 14vw, 140px)" }}>
                    <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-m)", margin: 0, lineHeight: 1.04, letterSpacing: "-.02em" }}>Rules &amp; Policies</h1>
                </div>
            </section>

            <section style={{ padding: "60px 48px 10px clamp(24px, 14vw, 140px)" }}>
                <div style={{ maxWidth: 820 }}>
                    <p style={{ fontSize: "var(--cs-size-2xl)", lineHeight: 1.6, color: "var(--cs-oxblood)", margin: "0 0 28px" }}>
                        Clay Space is a shared studio, and it works because everyone looks after it. These are the house rules every member and student agrees to. Questions? Ask staff, or email <a href="mailto:info@clayspacebk.com" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>info@clayspacebk.com</a>.
                    </p>
                    <nav aria-label="On this page" className="cs-rules-index">
                        {groups.map((g) => (
                            <div key={g.title}>
                                <h2>{g.title}</h2>
                                <ul>
                                    {g.rules.map((r) => <li key={r.id}><a href={`#${r.id}`}>{r.title}</a></li>)}
                                </ul>
                            </div>
                        ))}
                    </nav>
                </div>
            </section>

            {groups.map((g, gi) => (
                <section key={g.title} style={{ padding: "48px 0", background: gi % 2 ? "transparent" : "var(--cs-classes-ground)" }}>
                    <div style={{ padding: pad }}>
                        <div style={{ maxWidth: 820 }}>
                            <h2 style={{ fontSize: "var(--cs-size-heading)", letterSpacing: "-.02em", margin: "0 0 8px" }}>{g.title}</h2>
                            {g.rules.map((r) => (
                                <article key={r.id} id={r.id} className="cs-rule">
                                    <h3>{r.title}</h3>
                                    <p className="cs-rule-who">{r.who}</p>
                                    {r.paras.map((p, i) => <p key={i}>{p}</p>)}
                                    {r.link && <p><Link href={r.link.href} style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>{r.link.label} &rarr;</Link></p>}
                                </article>
                            ))}
                        </div>
                    </div>
                </section>
            ))}

            <section style={{ padding: "48px 48px 20px clamp(24px, 14vw, 140px)" }}>
                <div style={{ maxWidth: 820 }}>
                    <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-base)", lineHeight: 1.65, margin: "0 0 20px" }}>
                        New to Clay Space? The FAQ covers the basics, from clay bodies to firing.
                    </p>
                    <Link href="/faq" className="cs-btn" style={{ display: "inline-block", fontWeight: "var(--cs-weight-bold)", padding: "13px 28px", textDecoration: "none", letterSpacing: ".02em", borderRadius: "var(--cs-radius-interactive)" }}>Read the FAQ</Link>
                </div>
            </section>
            <div style={{ height: 40 }} />
        </main>

        <style dangerouslySetInnerHTML={{ __html: `
.cs-rules-index{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:22px 28px;padding:24px 0 8px;border-top:1px solid var(--cs-oxblood-a18)}
.cs-rules-index h2{font-size:var(--cs-size-2xs);font-weight:var(--cs-weight-bold);letter-spacing:.06em;text-transform:uppercase;color:color-mix(in srgb, var(--cs-oxblood) 62%, transparent);margin:0 0 8px}
.cs-rules-index ul{list-style:none;margin:0;padding:0}
.cs-rules-index li{margin:0 0 6px}
.cs-rules-index a{color:var(--cs-oxblood);font-weight:var(--cs-weight-medium);font-size:var(--cs-size-md);text-decoration:none}
.cs-rules-index a:hover{color:var(--cs-orange)}
.cs-rule{padding:26px 0 8px;border-bottom:1px solid var(--cs-oxblood-a18);scroll-margin-top:110px}
.cs-rule:last-child{border-bottom:0}
.cs-rule h3{font-size:var(--cs-size-2xl);font-weight:var(--cs-weight-bold);letter-spacing:-.01em;margin:0 0 4px;color:var(--cs-oxblood)}
.cs-rule p{color:color-mix(in srgb, var(--cs-oxblood) 86%, transparent);font-size:var(--cs-size-base);line-height:1.65;margin:0 0 14px}
.cs-rule p.cs-rule-who{color:var(--cs-orange);font-size:var(--cs-size-2xs);font-weight:var(--cs-weight-bold);letter-spacing:.06em;text-transform:uppercase;margin:0 0 12px}
` }} />
        <ShopModernFooter />
    </>
);

export default RulesMain;
