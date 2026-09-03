import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, FreeMode } from "swiper/modules";

// What happens in the studio, running as a marquee in place of client logos.
const DISCIPLINES = [
    'WHEEL THROWING',
    'HANDBUILDING',
    'GLAZE CHEMISTRY',
    'SLAB & COIL',
    'SGRAFFITO',
    'KILN FIRING',
    'TERRA SIGILLATA',
    'MOLD MAKING',
];

const StartupAgencyBrand = () => {
    return (
        <div className="st-brand-area st-brand-border st-brand-ptb p-relative">
            <div className="container container-1320">
                <div className="row align-items-center">
                    <div className="col-lg-3">
                        <div className="st-brand-heading">
                            <span>
                                WHAT WE <br />
                                MAKE AND TEACH <br />
                                AT 275 CALYER
                            </span>
                        </div>
                    </div>
                    <div className="col-lg-9">
                        <div className="st-brand-wrap">
                            <div className="swiper">
                                <Swiper
                                    className='st-brand-active slider-transtion'
                                    modules={[FreeMode, Autoplay]}
                                    loop={true}
                                    freeMode={true}
                                    spaceBetween={0}
                                    centeredSlides={true}
                                    allowTouchMove={false}
                                    speed={3000}
                                    autoplay={{
                                        delay: 1,
                                        disableOnInteraction: true,
                                    }}
                                    breakpoints={{
                                        '1600': { slidesPerView: 4 },
                                        '1400': { slidesPerView: 4 },
                                        '1200': { slidesPerView: 4 },
                                        '992': { slidesPerView: 4 },
                                        '768': { slidesPerView: 3 },
                                        '576': { slidesPerView: 3 },
                                        '0': { slidesPerView: 2 },
                                    }}
                                >
                                    {DISCIPLINES.map((discipline) => (
                                        <SwiperSlide key={discipline}>
                                            <div className="st-brand-item" style={{ padding: '0 34px', whiteSpace: 'nowrap' }}>
                                                <span style={{
                                                    fontSize: 18,
                                                    fontWeight: 600,
                                                    letterSpacing: '.08em',
                                                    color: 'rgba(69, 48, 48, .55)',
                                                }}>
                                                    {discipline}
                                                </span>
                                            </div>
                                        </SwiperSlide>
                                    ))}
                                </Swiper>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StartupAgencyBrand;
