
import clayspaceLogo from '../../../public/assets/img/logo/clayspace-logo.webp';
import { FooterSocialIcons } from './subComponents/FooterSocialIcons';
import StartupCopyright from './subComponents/StartupCopyright';
import { ArrowSixteen } from '@/svg/ArrowIcons';
import Image from 'next/image';
import Link from 'next/link';

const StartupAgencyFooter = () => {
    return (
        <footer>
            {/* -- footer area start -- */}
            <div className="st-footer-area pt-115">
                <div className="container container-1320">
                    <div className="st-footer-top-border p-relative">
                        <div className="row">
                            <div className="col-xl-5 col-lg-5 col-md-7">
                                <div className="st-footer-widget st-footer-col-1 mb-70 tp_fade_anim" data-delay=".3">
                                    <div className="ar-footer-logo mb-30">
                                        <Link href="/"><Image width={140} src={clayspaceLogo} alt="Clay Space" /></Link>
                                    </div>
                                    <div className="st-footer-widget-content">
                                        <p>
                                            Mon–Sat 10am–9:30pm &middot; Sun 10am–9pm <br />
                                            Open 24/7 for members
                                        </p>
                                    </div>
                                    {/* footer social */}
                                    <div className="st-footer-widget-social">
                                        <span className="st-footer-widget-social-title">Follow us on:</span>
                                        <FooterSocialIcons className='tp-footer-widget-social' />
                                    </div>
                                </div>
                            </div>
                            <div className="col-xl-4 col-lg-4 col-md-5">
                                <div className="st-footer-widget st-footer-col-2 mb-70 tp_fade_anim" data-delay=".5">
                                    <div className="st-footer-widget-box d-lg-flex">
                                        <h4 className="st-footer-widget-title">Find us</h4>
                                        <div className="st-footer-widget-info">
                                            <div className="st-footer-widget-info-title">
                                                <Link className="tp-line-black" href="/contact">275 Calyer Street, Brooklyn NY</Link>
                                            </div>
                                            <div className="st-footer-widget-info-title">
                                                <Link className="tp-line-black" href="mailto:info@clayspacebk.com">info@clayspacebk.com</Link>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="col-xl-3 col-lg-3 col-md-5">
                                <div className="st-footer-widget st-footer-col-3 mb-70 tp_fade_anim" data-delay=".6">
                                    <div className="st-footer-widget-box d-lg-flex">
                                        <h4 className="st-footer-widget-title">Quick link</h4>
                                        <div className="st-footer-widget-menu">
                                            <ul>
                                                <li><Link className="tp-line-black" href="/classes">For Adults</Link></li>
                                                <li><Link className="tp-line-black" href="/after-school-program">For Kids</Link></li>
                                                <li><Link className="tp-line-black" href="/membership">Membership</Link></li>
                                                <li><Link className="tp-line-black" href="/events">Events</Link></li>
                                                <li><Link className="tp-line-black" href="/gift-cards">Gift Cards</Link></li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="st-footer-top-icon">
                            <span><ArrowSixteen strokeColor="#453030" /></span>
                        </div>
                    </div>
                </div>
            </div>

            {/* footer copyright */}
            <StartupCopyright />

            {/* -- footer area end -- */}
        </footer>
    );
};

export default StartupAgencyFooter;