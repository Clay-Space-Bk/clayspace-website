"use client"
import clayspaceLogo from '../../../public/assets/img/logo/clayspace-logo.webp';
import ClayAuthPanel from '@/components/clayspace/ClayAuthPanel';
import ClayMegaMenu from '@/components/clayspace/ClayMegaMenu';
import ClayNavRail from '@/components/clayspace/ClayNavRail';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface ShopModernHeaderProps {
    variantClass?: string;
    useWhiteLogo?: boolean;
}

const logoStyle: React.CSSProperties = {
    position: 'fixed', top: 18, right: 24, zIndex: 1001,
    background: 'none', border: 0, cursor: 'pointer', padding: 0, lineHeight: 0,
    filter: 'drop-shadow(0 4px 14px rgba(0,0,0,.22))',
};

const ShopModernHeader: React.FC<ShopModernHeaderProps> = () => {
    const [navOpen, setNavOpen] = useState(false);
    const [authOpen, setAuthOpen] = useState(false);

    return (
        <>
            {/* Desktop (900px+): mega menu bar, and the logo goes home. */}
            <ClayMegaMenu onAuth={() => setAuthOpen(true)} />
            <Link href="/" className="clay-logo-desktop" style={logoStyle} aria-label="Clay Space — home">
                <Image width={84} src={clayspaceLogo} alt="" priority />
            </Link>

            {/* Mobile (under 900px): the icon rail is always on the right edge;
                the floating logo sits beside it and toggles it open. */}
            <button
                onClick={() => setNavOpen((o) => !o)}
                aria-label="Toggle menu"
                className="clay-logo-mobile"
                style={logoStyle}
            >
                <Image width={84} src={clayspaceLogo} alt="Clay Space — open menu" priority />
            </button>
            <ClayNavRail
                open={navOpen}
                onOpen={() => setNavOpen(true)}
                onClose={() => setNavOpen(false)}
                onAuth={() => setAuthOpen(true)}
            />

            <ClayAuthPanel open={authOpen} onClose={() => setAuthOpen(false)} />
        </>
    );
};

export default ShopModernHeader;
