'use client';
import ClayMailingList from '@/components/clayspace/ClayMailingList';
import ShopModernCopyright from './subComponents/ShopModernCopyright';
import Link from 'next/link';
import { useFooter } from '@/components/clayspace/FooterContext';

// Footer groups come from the published snapshot (contract v1.3 `footer`,
// src/lib/content/footer.ts) through FooterContext, else the built-in footer
// (src/lib/content/builtin/footer.ts) — which renders the same markup this
// component hand-wrote before v1.3. Four groups or fewer keep quarter columns.
const ShopModernFooter = () => {
    const groups = useFooter();
    const col = groups.length <= 4 ? 'col-lg-3' : 'col-lg-2';
    return (
        <footer>
            {/* -- footer area start -- */}
            <div className="tp-footer-area tp-footer-shop-style pt-60 pb-30" style={{ backgroundColor: "var(--cs-brown)" }}>
                <div className="container-fluid p-0">
                    <div className="tp-footer-shop-top">
                        <div className="row gx-0">
                            {groups.map((g, i) => (
                                <div key={i} className={`${col} col-6`}>
                                    <div className="tp-footer-shop-widget tp-footer-shop-col-1">
                                        <h4 className="tp-footer-shop-widget-title">{g.label}</h4>
                                        <ul>
                                            {g.links.map((l, j) => (
                                                <li key={j}>
                                                    {l.external
                                                        ? <a className="tp-line-white" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
                                                        : <Link className="tp-line-white" href={l.href}>{l.label}</Link>}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <ClayMailingList />

                    <div className="tp-footer-shop-big-text">
                        <div className="row">
                            <div className="col-lg-12">
                                <div className="tp-hero-shop-title tp-char-animation" style={{ fontWeight: "var(--cs-weight-regular)" }}>clay space</div>
                            </div>
                        </div>
                    </div>
                    {/*Footer copyright */}
                    <ShopModernCopyright />
                </div>
            </div>
            {/* -- footer area end -- */}

        </footer>
    );
};

export default ShopModernFooter;