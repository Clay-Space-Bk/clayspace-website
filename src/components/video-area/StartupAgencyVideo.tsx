import StartupAgencyVideoTextSlider from '../text-slider/StartupAgencyVideoTextSlider';
import videoThumb from '../../../public/assets/img/clayspace/studio/studio-wheel-room.jpg';
import avaterImg from '../../../public/assets/img/clayspace/products/product-02.jpg';
import { useVideoModal } from '@/provider/VideoProvider';
import { QuoteIconFour, VideoPlayIcon } from '@/svg';
import StaticImage from '@/components/clayspace/StaticImage';

const StartupAgencyVideo = () => {
    const { playVideo } = useVideoModal();

    return (
        <div className="st-video-area">
            <div className="st-video-wrapper p-relative">
                {/* Testimonial Section */}
                <div className="st-video-item">
                    <div className="creative-choose-text z-index-1">
                        <p>
                            <span className="creative-choose-text-top">
                                <QuoteIconFour />
                                We believe
                            </span>
                            <br />
                            <span className="creative-choose-text-middle">everyone is creative — clay</span>
                            <br />
                            <span className="creative-choose-text-bottom">is how we prove it</span>
                        </p>

                        <div className="creative-choose-avater-box d-inline-flex align-items-center">
                            <div className="creative-choose-avater">
                                <StaticImage slot="avatar" src={avaterImg} alt="Clay centered on the wheel" />
                            </div>
                            <div className="creative-choose-avater-info">
                                <h4>Janine Sopp</h4>
                                <span>Founding Director, Clay Space</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Video Thumbnail Section */}
                <div className="st-video-img">
                    {/* Below the hero (92vh), so lazy like every other home image; srcset from images:responsive. */}
                    <StaticImage
                        slot="fullBleed"
                        style={{ width: "100%", height: "auto" }}
                        className="w-100"
                        data-speed=".8"
                        src={videoThumb}
                        alt="The Clay Space wheel room, rows of wheels under tall factory windows"
                    />
                    <VideoPlayButton onClick={() => playVideo("VCPGMjCW0is")} />
                </div>

                {/* Slider Text Section */}
                <StartupAgencyVideoTextSlider />
            </div>
        </div>
    );
};

const VideoPlayButton = ({ onClick }: { onClick: () => void }) => (
    <button
        onClick={onClick}
        className="popup-video dgm-testimonial-playbtn z-index-1"
        aria-label="Play video"
    >
        <span>
            <VideoPlayIcon />
        </span>
    </button>
);



export default StartupAgencyVideo;