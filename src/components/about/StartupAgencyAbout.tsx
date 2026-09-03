import membersIcon from '../../../public/assets/img/clayspace/icons/members.svg';
import heroShape from '../../../public/assets/img/home-12/hero/hero-shape.png';
import vesselIcon from '../../../public/assets/img/clayspace/icons/vessel.svg';
import ClayCutout from '../clayspace/ClayCutout';
import AnimatedCounterTwo from '../counter/AnimatedCounterTwo';
import { ArrowSvg } from '@/svg';
import Image from 'next/image';
import Link from 'next/link';

// Constants
const COUNTER_DATA = [
    {
        id: 1,
        value: 30,
        suffix: '+',
        description: 'House-made glazes\nmixed on site',
        delay: '.3',
    },
    {
        id: 2,
        value: 6,
        suffix: '',
        description: 'Kilns firing, from\n1.4 to 16 cu ft',
        delay: '.5',
    }
];

const StartupAgencyAbout = () => {
    return (
        <div className="st-about-area st-about-ptb p-relative pt-160 pb-160">
            <div className="st-about-shape" data-speed=".9">
                <Image src={heroShape} alt="" />
            </div>
            <div className="container container-1320">
                <div className="row">
                    <div className="col-lg-6">
                        <div className="st-about-wrap pl-80">
                            <div className="st-about-card">
                                <div className="st-about-card-content">
                                    <div className="st-about-card-top d-flex align-items-center justify-content-between mb-35">
                                        <div className="st-about-card-tag">
                                            <span>EST. 2006</span>
                                        </div>
                                        <div className="st-about-card-btn">
                                            <Link href="/about">
                                                <ArrowSvg />
                                            </Link>
                                        </div>
                                    </div>
                                    <div className="st-about-card-thumb text-center mb-35">
                                        <Image src={vesselIcon} alt="A thrown vessel" />
                                    </div>
                                    <div className="st-about-card-bottom">
                                        <span>Greenpoint <br />
                                            ceramic arts center</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="col-lg-6">
                        <div className="st-about-wrapper">
                            <div className="st-about-heading mb-60">
                                <div className="tp_fade_anim" data-delay=".3">
                                    <h4 className="st-about-title">Our mission is to cultivate a <br />
                                        sharing culture that uplifts and <br />
                                        nurtures clay artists and makers <br />
                                        at every level of growth.</h4>
                                </div>
                            </div>
                            <div className="st-about-box">
                                <div className="tp-about-funcact-wrap">
                                    <div className="tp-about-avater-info">
                                        <Image className="tp_fade_anim" data-delay=".3" data-fade-from="right" src={membersIcon} alt="Clay Space members" />
                                        <div className="tp_text_anim">
                                            <p>In the heart of Greenpoint, a 7-minute walk from the <br /> Greenpoint Ave G stop. Open 24/7 for members.</p>
                                        </div>
                                    </div>
                                    <div className="row">
                                        {COUNTER_DATA.map((count) => (
                                            <div className="col-md-6 col-sm-6" key={count.id}>
                                                <div
                                                    className="tp-about-funcact-item tp_fade_anim mb-30"
                                                    data-delay={count.delay}
                                                >
                                                    <span>
                                                        <AnimatedCounterTwo min={0} max={count.value} />
                                                        {count.suffix}
                                                    </span>
                                                    <p dangerouslySetInnerHTML={{ __html: count.description.replace('\n', '<br />') }} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="row justify-content-center">
                    <div className="col-lg-5">
                        <div className="st-about-thumb-box" data-speed="1.1">
                            <ClayCutout
                                src="/assets/img/clayspace/products/product-01.jpg"
                                alt="A pot being thrown on the wheel at Clay Space"
                                shape="jug"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StartupAgencyAbout;
