import { PortfolioDT } from '@/data/portfolioData';
import { ArrowThirteen } from '@/svg';
import StaticImage from '@/components/clayspace/StaticImage';
import Link from 'next/link';

interface itemsPropsDt {
    item: PortfolioDT;
}

const StartupPortfolioItemCard = ({ item }: itemsPropsDt) => {
    return (
        <div className={`st-portfolio-item ${item.itemClass} z-index-1 mb-30`}>
            <div className="st-portfolio-item-thumb">
                <Link href={item.link}>
                    <StaticImage slot="gallery" src={item.image} alt={item.title} />
                </Link>
            </div>
            <div className="st-portfolio-item-content">
                <h4 className="st-portfolio-item-title">
                    <Link href={item.link}>{item.title}</Link>
                </h4>
                <div className="st-portfolio-item-btn">
                    <Link className="tp-line-black" href={item.link}>
                        See our story <span><ArrowThirteen /></span>
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default StartupPortfolioItemCard;


