"use client"
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, FreeMode } from "swiper/modules";

interface Slide {
    content: string;
}

const ShopModernTextSlider = ({ varientClass = "shop-text-slider-style" }) => {
    // Data for the slides
    const phrases = [
        "Handmade in Greenpoint",
        "Classes · Workshops · Camps",
        "Shop · Café · Studio",
        "Members fire 24/7",
        "Open 7 Days a Week",
    ];
    const slides: Slide[] = Array(10)
        .fill(null)
        .map((_, i) => ({ content: phrases[i % phrases.length] }));

    return (
        <div className={`shop-text-slider-area ${varientClass}`}>
            <div className="shop-text-slider-wrap">
                <Swiper
                    className="shop-text-slider-active slide-transtion"
                    modules={[FreeMode, Autoplay]}
                    loop={true}
                    speed={3000}
                    slidesPerView="auto"
                    freeMode={true}
                    spaceBetween={0}
                    centeredSlides={true}
                    allowTouchMove={false}
                    autoplay={{
                        delay: 1,
                        disableOnInteraction: true,
                    }}
                    breakpoints={{
                        1400: { slidesPerView: 5 },
                        1200: { slidesPerView: 4 },
                        992: { slidesPerView: 3 },
                        768: { slidesPerView: 3 },
                        576: { slidesPerView: 2 },
                        380: { slidesPerView: 1 },
                    }}
                >
                    {slides.map((slide, index) => (
                        <SwiperSlide key={`text-slide-${index}`}>
                            <div className="shop-text-slider-item">
                                <span>{slide.content}</span>
                            </div>
                        </SwiperSlide>
                    ))}
                </Swiper>
            </div>
        </div>
    );
};

export default ShopModernTextSlider;