import { PortfolioDT } from '@/data/portfolioData';
import Link from 'next/link';
import React from 'react';

interface PerspectiveSlideCardProps {
    item: PortfolioDT;
}

const PerspectiveSlideCard: React.FC<PerspectiveSlideCardProps> = ({ item }) => {
    return (
        <div className="tp-perspective-main">
            <div className="tp-perspective-inner">
                <div
                    className="tp-perspective-image"
                    style={{ backgroundImage: `url(${item.image.src})`, position: 'relative' }}
                >
                    {/* subtle orange scrim so the text stays readable over the photo */}
                    <div
                        aria-hidden
                        style={{
                            position: 'absolute',
                            inset: 0,
                            background:
                                'linear-gradient(90deg, rgba(184,83,56,0.52) 0%, rgba(184,83,56,0.28) 32%, rgba(184,83,56,0.10) 58%, rgba(184,83,56,0.05) 100%)',
                            pointerEvents: 'none'
                        }}
                    />
                    <div className="tp-perspective-content" style={{ position: 'relative', zIndex: 2 }}>
                        <span className="tp-perspective-category tp_reveal_anim" style={{ textShadow: '0 2px 14px rgba(70,25,12,0.45)' }}>
                            {item.category}
                        </span>
                        <h1
                            className="tp-perspective-title tp_reveal_anim not-hide-cursor" data-cursor="Explore" style={{ textShadow: '0 3px 22px rgba(70,25,12,0.5)' }}>
                            <Link className="cursor-hide" href={item.link}>
                                {item.title}
                            </Link>
                        </h1>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PerspectiveSlideCard;