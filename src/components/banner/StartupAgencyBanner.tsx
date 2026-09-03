import bannerImg from "../../../public/assets/img/clayspace/products/product-05.jpg";
import bgShapeImg from "../../../public/assets/img/home-12/banner/circle-bg.png";
import handsIcon from "../../../public/assets/img/clayspace/icons/hands.svg";
import ringTextImg from "../../../public/assets/img/clayspace/icons/ring-text.svg";
import Image from 'next/image';

const StartupAgencyBanner = () => {
    return (
        <div className="st-banner-area p-relative">
            <div className="st-banner-wrap">
                <Image style={{ width: "100%", height: "auto" }} className="w-100" src={bannerImg} alt="An instructor guiding a student's hands at the wheel" data-speed=".8" />
            </div>
            <div className="st-banner-text-shape">
                <div className="st-banner-text-bg z-index-1">
                    <Image className="bg-shape" src={bgShapeImg} alt="" />
                    <div className="crp-text-shape-wrap">
                        <Image className="crp-text-shape-1" src={handsIcon} alt="" />
                        <Image className="crp-text-shape-2" src={ringTextImg} alt="Clay Space · Greenpoint BK · Est 2006" />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StartupAgencyBanner;
