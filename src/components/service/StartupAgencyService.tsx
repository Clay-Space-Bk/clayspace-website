import StartupAgencyItem from './subComponents/StartupAgencyItem';
import { servicesDT } from '@/types/service-d-t';
import servicesData from '@/data/serviceData';

const StartupAgencyService = () => {
    const displayedServices: servicesDT[] = servicesData.slice(38, 42);

    return (
        <div className="st-service-area st-service-ptb pt-160 pb-160" >
            <div className="container container-1320">
                <div className="row">
                    <div className="col-lg-5">
                        <div className="st-service-heading mb-70 tp_fade_anim" data-delay=".3">
                            <span className="tp-section-subtitle st">{`// WAYS IN`}</span>
                        </div>
                    </div>
                    <div className="col-lg-7">
                        <div className="st-service-heading mb-70">
                            <h3 className="tp-section-title-playfair mb-20 tp_fade_anim" data-delay=".3">
                                FIND YOUR PLACE <br />
                                AT THE <span>WHEEL</span>
                            </h3>
                            <div className="tp_text_anim">
                                <p>
                                    Whether you have never touched clay or you are running a production <br />
                                    line, there is a bench here with your name on it.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {displayedServices.map((service, index) => (
                    <StartupAgencyItem
                        key={index}
                        service={service}
                    />
                ))}
            </div>
        </div>
    );
};

export default StartupAgencyService;