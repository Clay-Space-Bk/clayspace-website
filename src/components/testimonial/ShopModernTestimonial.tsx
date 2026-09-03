import { TestimonialDT } from '@/types/testimonial-d-t';
import { StarIconTwo } from '@/svg';
import Image from 'next/image';

const clayReviews: TestimonialDT[] = [
    { id: 1, quote: "The community here is everything. I came in never having touched clay and left with a practice I love.", name: "Maya R." },
    { id: 2, quote: "Best studio in Brooklyn. The instructors are patient, the space is gorgeous, and firings are quick.", name: "Daniel K." },
    { id: 3, quote: "My kids count down the days to Clay Camp every summer. They come home glowing (and covered in clay).", name: "Priya S." },
    { id: 4, quote: "Membership changed my work — 24/7 access, 30+ house glazes, and the friendliest people in Greenpoint.", name: "Jordan T." },
    { id: 5, quote: "Booked a ClayDate for our anniversary — hands down our favorite date night in the city.", name: "Sam & Lee" },
    { id: 6, quote: "TryNight was the perfect intro. No pressure, tons of fun, and I walked away with a mug I actually use.", name: "Alex M." },
    { id: 7, quote: "The café is such a nice touch — coffee, a pastry, and an afternoon at the wheel. Perfect.", name: "Nina B." },
    { id: 8, quote: "From my first beginner class to my own shelf, Clay Space grew with me every step of the way.", name: "Chris H." },
];

const ShopModernTestimonial = () => {
    const displayTestimonial: TestimonialDT[] = clayReviews;

    const renderStars = () => {
        return Array(5).fill(0).map((_, i) => (
            <span key={i}><StarIconTwo color='#CE8065' /></span>
        ));
    };

    return (
        <div className="tp-product-testimonial-ptb pb-100">
            <div className="container container-1750">
                <div className="row">
                    <div className="col-lg-12">
                        <div className="tp-product-testimonial-heading mb-20">
                            <h3 className="tp-product-testimonial-title">CUSTOMER REVIEWS</h3>
                        </div>
                    </div>
                </div>
                <div className="row">
                    <div className="col-lg-12">
                        <div className='app-testimonial-wrapper'>
                            <div className="app-testimonial-slider d-flex">
                                {displayTestimonial.map((testimonial) => (
                                    <div key={testimonial.id} className="app-testimonial-item tp-product-testimonial-item">
                                        <div className="app-testimonial-item-star">
                                            {renderStars()}
                                        </div>
                                        <div className="app-testimonial-item-content">
                                            <p>{testimonial.quote}</p>
                                        </div>
                                        <div className="tp-product-testimonial-user">
                                            <div className="tp-product-testimonial-user-thumb">
                                                {testimonial.avatar && <Image style={{ width: "100%", height: "auto" }} src={testimonial.avatar} alt={testimonial.name} />}
                                            </div>
                                            <div className="tp-product-testimonial-user-title">
                                                <h4 className="tp-product-testimonial-user-name">{testimonial.name}</h4>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ShopModernTestimonial;