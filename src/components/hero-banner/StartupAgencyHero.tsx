import { ArrowFourteen } from '@/svg';
import Link from 'next/link';
import { Fragment } from 'react';

/** Built-in hero heading. Published copy can replace it: page "/", block "hero.title". "\n" breaks a line. */
export const HERO_TITLE = "Clay Space is a ceramic center\noffering memberships, classes\n& community events for all ages\nin Greenpoint, Brooklyn.";

const StartupAgencyHero = ({ title = HERO_TITLE }: { title?: string }) => {
    const lines = title.split("\n");
    return (
        <div className="st-hero-area st-hero-ptb tp-bounce-trigger p-relative">
            <div className="st-hero-border">
                <div className="tp-border-line-wrap">
                    <div className="tp-border-line"></div>
                    <div className="tp-border-line line-2"></div>
                    <div className="tp-border-line line-3"></div>
                    <div className="tp-border-line line-4"></div>
                </div>
            </div>

            {/* Primary action, parked under the floating logo in the top right. */}
            <div className="st-hero-btn clay-hero-cta tp-bounce">
                <Link href="/studio-map/">
                    <span className="st-hero-btn-text">TOUR </span>
                    <span className="st-hero-btn-svg">
                        <ArrowFourteen />
                    </span>
                </Link>
            </div>

            <div className="container container-1320">
                <div className="row justify-content-center">
                    <div className="col-xl-12">
                        <div className="st-hero-heading-box z-index-1">
                            <h1 className="clay-hero-line">
                                {lines.map((line, i) => (
                                    <Fragment key={i}>{i > 0 && <br />}{i < lines.length - 1 ? `${line} ` : line}</Fragment>
                                ))}
                            </h1>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StartupAgencyHero;
