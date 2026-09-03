import { EasyReturnIcon, FastShippingIcon, SecurePaymentIcon } from '@/svg/FeaturesIcons';

const ShopModernFeature = () => {
    const features = [
        {
            id: 1,
            title: "Made in Greenpoint",
            description: "Every piece is made, glazed and fired by hand in our studio at 275 Calyer Street.",
            icon: <FastShippingIcon />,
            delay: ".3"
        },
        {
            id: 2,
            title: "Secure checkout",
            description: "Book classes, camps or shop the studio with the world's most trusted, secure payment methods.",
            icon: <SecurePaymentIcon />,
            delay: ".5"
        },
        {
            id: 3,
            title: "Pickup & pieces ready",
            description: "Finished work is ready in about six weeks — we'll email you the moment it's out of the kiln.",
            icon: <EasyReturnIcon />,
            delay: ".7"
        }
    ];

    return (
        <div className="tp-shop-feature-ptb pb-120">
            <div className="container container-1200">
                <div className="tp-shop-feature-wrap">
                    <div className="row">
                        {features.map((feature) => (
                            <div
                                key={feature.id}
                                className="col-xl-4 col-md-6 tp_fade_anim"
                                data-delay={feature.delay}
                            >
                                <div className="tp-shop-feature-item mb-30 text-center">
                                    <span>{feature.icon}</span>
                                    <h4>{feature.title}</h4>
                                    <p>{feature.description}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ShopModernFeature;