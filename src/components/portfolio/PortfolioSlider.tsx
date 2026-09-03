import Link from 'next/link';
// Real Clay Space photos extracted from the live-site content PDF (parity).
import kidsImg from '../../../public/assets/img/clayspace/parity/for-kids.jpg';
import membershipImg from '../../../public/assets/img/clayspace/parity/membership.jpg';
import aboutImg from '../../../public/assets/img/clayspace/parity/about.jpg';
import eventsImg from '../../../public/assets/img/clayspace/parity/events.jpg';
import giftImg from '../../../public/assets/img/clayspace/parity/gift-cards.jpg';
import studentImg from '../../../public/assets/img/clayspace/parity/student-portal.jpg';
import memberImg from '../../../public/assets/img/clayspace/parity/member-portal.jpg';
import firingImg from '../../../public/assets/img/clayspace/parity/outside-firing.jpg';

// Clay Space horizontal showcase — each slide is a nav category with its dropdown
// exposed (title + clickable sub-links), over a looping video or a parallax image.
// Parity with clayspacebk.com nav: For Adults, For Kids, Membership, About, Events,
// Gift Cards, Student Portal, Member Portal, Outside Firing Portal.
type Sub = { label: string; href: string };
type Card = { title: string; media: string; type: 'video' | 'image'; items: Sub[] };

const cards: Card[] = [
    {
        title: 'For Adults',
        media: '/assets/img/adult-member.mp4',
        type: 'video',
        items: [
            { label: 'Semester Classes', href: '/classes' },
            { label: 'TryNight & ClayDate', href: '/classes' },
            { label: 'Workshops', href: '/workshops' },
            { label: 'Private Lessons, Parties, Events', href: '/events' },
        ],
    },
    {
        title: 'For Kids',
        media: kidsImg.src,
        type: 'image',
        items: [
            { label: 'After School Program', href: '/camps' },
            { label: 'TryDays', href: '/camps' },
            { label: 'Clay Date', href: '/camps' },
            { label: 'Clay Camp', href: '/camps' },
            { label: 'Private Lessons & Party for Kids', href: '/events' },
        ],
    },
    {
        title: 'Membership',
        media: membershipImg.src,
        type: 'image',
        items: [
            { label: 'Studio Membership', href: '/membership' },
            { label: 'Amenities', href: '/about#amenities' },
            { label: 'Residency Program', href: '/about#equity' },
        ],
    },
    {
        title: 'About',
        media: aboutImg.src,
        type: 'image',
        items: [
            { label: 'Our Story', href: '/about#story' },
            { label: 'Meet the Team', href: '/about#team' },
            { label: 'Services', href: '/about#services' },
            { label: 'FAQ', href: '/about#faq' },
            { label: 'Contact us', href: '/contact' },
        ],
    },
    {
        title: 'Events',
        media: eventsImg.src,
        type: 'image',
        items: [
            { label: 'Brooklyn Throw Down', href: '/events' },
            { label: 'Greenpoint Open Studios', href: '/events' },
            { label: "Members' Holiday Market", href: '/events' },
        ],
    },
    {
        title: 'Gift Cards',
        media: giftImg.src,
        type: 'image',
        items: [
            { label: 'Programs Gift Card', href: '/gift-cards' },
            { label: 'Shop Gift Card', href: '/gift-cards' },
        ],
    },
    {
        title: 'Student Portal',
        media: studentImg.src,
        type: 'image',
        items: [{ label: 'Student Login', href: '/login' }],
    },
    {
        title: 'Member Portal',
        media: memberImg.src,
        type: 'image',
        items: [{ label: 'Member Login', href: '/login' }],
    },
    {
        title: 'Outside Firing Portal',
        media: firingImg.src,
        type: 'image',
        items: [{ label: 'Firing Login', href: '/login' }],
    },
];

const scrim = 'linear-gradient(180deg, rgba(26,20,17,.05) 0%, rgba(26,20,17,.15) 40%, rgba(26,20,17,.82) 100%)';

const PortfolioSlider = () => {
    return (
        <div className="parallax-slider-wrapper">
            <div className="parallax-sliders">
                <div className="parallax-slider-inner">
                    {/* Card one — full-bleed featured hero. Starts at full viewport width and
                        scrolls off to the left as the strip advances, revealing the normal cards.
                        Text stays on screen like the other cards; Register CTA reveals on hover. */}
                    <div className="parallax-item clay-hero" style={{ width: 'calc(100vw - 170px)', flex: '0 0 calc(100vw - 170px)' }}>
                        <img
                            src="/assets/img/home3.png"
                            alt="Clay Space storefront in Greenpoint, Brooklyn"
                            style={{ position: 'absolute', inset: 0, height: '100%', width: '100%', maxWidth: 'none', objectFit: 'cover', objectPosition: 'center' }}
                        />

                        {/* featured semester — anchored to the right; Register CTA reveals on hover.
                            No scrim: the video shows clean, text stays legible via text-shadow. */}
                        {/* subtle dark card behind the copy, centred on the page; text left-aligned */}
                        {/* subtle dark card — centred then nudged 100px down; flex layout for even spacing */}
                        <div className="parallax-content" style={{ opacity: 1, visibility: 'visible', top: '50%', left: '50%', right: 'auto', bottom: 'auto', transform: 'translate(-50%, calc(-50% + 250px))', margin: 0, zIndex: 56, textAlign: 'left', width: 470, height: 100, boxSizing: 'border-box', padding: '14px 22px', background: 'rgba(22,16,12,.5)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', border: '1px solid rgba(255,255,255,.08)', display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 20 }}>
                            <h2 style={{ flex: 1, margin: 0, color: '#fff', fontFamily: 'var(--tp-ff-marcellus)', fontWeight: 400, fontSize: 12, lineHeight: 1.4, letterSpacing: '-.02em' }}>
                                <strong style={{ fontWeight: 700 }}>CLAY SPACE</strong> is a Greenpoint ceramics center offering memberships, classes, and events for clay artists at every level.
                            </h2>
                            <Link href="/about" className="clay-see-studio" style={{ flex: 'none', display: 'inline-block', margin: 0, padding: '10px 20px', background: 'transparent', color: '#fff', fontWeight: 700, fontSize: 12, letterSpacing: '.06em', textTransform: 'uppercase', borderRadius: 0, textDecoration: 'none', border: '1px solid rgba(255,255,255,.55)', whiteSpace: 'nowrap', transition: 'background .2s ease, border-color .2s ease' }}>See Studio</Link>
                        </div>
                    </div>

                    {cards.map((c) => (
                        <div key={c.title} className="parallax-item">
                            {c.type === 'video' ? (
                                <video
                                    className="parallax-drift"
                                    autoPlay
                                    muted
                                    loop
                                    playsInline
                                    preload="metadata"
                                    style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: 1000, marginLeft: -250, objectFit: 'cover', willChange: 'transform' }}
                                >
                                    <source src={c.media} type="video/mp4" />
                                </video>
                            ) : (
                                <div className="parallax-img" style={{ backgroundImage: `url(${c.media})` }}></div>
                            )}

                            {/* always-on scrim so the category + links stay readable */}
                            <div style={{ position: 'absolute', inset: 0, background: scrim, zIndex: 2, pointerEvents: 'none' }} />

                            <div className="parallax-content" style={{ opacity: 1, visibility: 'visible', bottom: 0, marginBottom: 0, zIndex: 56 }}>
                                {/* title — its bottom sits at 200px (the fixed band below holds the links) */}
                                <h4 style={{ marginBottom: 0 }}>{c.title}</h4>
                                <div style={{ height: 200, display: 'flow-root' }}>
                                    <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                        {c.items.map((it) => (
                                            <li key={it.label}>
                                                <Link href={it.href} className="clay-slide-link" style={{ color: 'rgba(255,255,255,.94)', textDecoration: 'none', fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.2, display: 'inline-block' }}>
                                                    {it.label}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    ))}

                    {/* Final panel — Visit us (Google Maps) */}
                    <div className="parallax-item">
                        <iframe
                            title="Clay Space — 275 Calyer Street, Greenpoint Brooklyn"
                            src="https://maps.google.com/maps?q=275%20Calyer%20Street%2C%20Brooklyn%2C%20NY%2011222&z=15&output=embed"
                            style={{ width: '100%', height: '100%', border: 0, display: 'block', filter: 'grayscale(1) contrast(.92) brightness(1.03)' }}
                            loading="lazy"
                        />
                        <div style={{ position: 'absolute', left: 0, bottom: 0, zIndex: 3, width: 'min(370px, 90%)', margin: '0 0 30px 30px', background: '#FFFDFB', padding: '24px 26px 26px', boxShadow: '0 16px 44px rgba(26,20,17,.32)', pointerEvents: 'auto' }}>
                            <span style={{ display: 'block', color: 'var(--cs-orange)', fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', fontSize: 12, marginBottom: 6 }}>Greenpoint, Brooklyn</span>
                            <h4 style={{ margin: '0 0 12px', color: '#1F1A17', fontSize: 34, lineHeight: 1, letterSpacing: '-1.5px', fontFamily: 'var(--tp-ff-marcellus)' }}>Visit Us</h4>
                            <p style={{ margin: '0 0 16px', color: '#3c352f', fontSize: '.95rem', lineHeight: 1.5 }}>275 Calyer Street<br />Brooklyn, NY 11222</p>
                            <a href="https://www.google.com/maps/dir/?api=1&destination=275+Calyer+Street+Brooklyn+NY+11222" target="_blank" rel="noopener noreferrer" className="cs-visit-dir" style={{ display: 'inline-block', background: 'var(--cs-orange)', color: '#fff', fontWeight: 700, fontSize: 13, letterSpacing: '.04em', textTransform: 'uppercase', padding: '11px 22px', textDecoration: 'none', marginBottom: 16, transition: 'background .2s ease' }}>Get Directions →</a>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                                <a href="tel:+17185550142" className="cs-visit-link" style={{ color: '#B14D1D', fontWeight: 700, fontSize: '.95rem', textDecoration: 'none' }}>(718) 555-0142</a>
                                <a href="mailto:info@clayspacebk.com" className="cs-visit-link" style={{ color: '#B14D1D', fontWeight: 700, fontSize: '.95rem', textDecoration: 'none' }}>info@clayspacebk.com</a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <style dangerouslySetInnerHTML={{ __html: '.clay-slide-link:hover{color:#F98A5B !important}.clay-hero:hover .clay-cta-row{opacity:1 !important;transform:translateY(0) !important}.clay-register:hover{background:#D94A12 !important}.clay-see-studio:hover{background:var(--cs-orange) !important;border-color:var(--cs-orange) !important;color:#fff !important}.cs-visit-dir:hover{background:#D94A12 !important}.cs-visit-link:hover{color:var(--cs-orange) !important}' }} />
        </div>
    );
};

export default PortfolioSlider;
