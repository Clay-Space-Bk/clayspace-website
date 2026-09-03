import PerspectiveSlideCard from '@/components/portfolio/subComponents/PerspectiveSlideCard';
import CursorAndBackgroundProvider from '@/components/provider/CustomCursorProvider';
import ScrollSmoothProvider from '@/components/provider/ScrollSmoothProvider';
import AnimationWrapper from '@/components/shared/Animation/AnimationWrapper';
import { PortfolioDT } from '@/data/portfolioData';
import classesImg from '../../../../public/assets/img/clayspace/about/about-1.jpg'; // group class in the studio
import campsImg from '../../../../public/assets/img/clayspace/products/product-01.jpg'; // bright wheel scene
import workshopsImg from '../../../../public/assets/img/clayspace/about/about-2.jpg'; // hands-on technique
import membershipImg from '../../../../public/assets/img/clayspace/about/about-3.jpg'; // solo member at work
import ceramicsImg from '../../../../public/assets/img/clayspace/products/product-08.jpg'; // finished ware
import cafeImg from '../../../../public/assets/img/clayspace/products/product-10.jpg'; // rustic tea set

// Real Clay Space sections — each slide reflects an offering, with the same
// section imagery the storefront pages use.
const claySpaceSlides: PortfolioDT[] = [
  { id: 1, image: classesImg, category: 'Adults', title: 'Semester Classes', link: '/classes' },
  { id: 2, image: campsImg, category: 'Kids', title: 'Summer Camps', link: '/camps' },
  { id: 3, image: workshopsImg, category: 'One-off', title: 'Workshops & TryNights', link: '/workshops' },
  { id: 4, image: membershipImg, category: 'Studio', title: 'Memberships', link: '/membership' },
  { id: 5, image: ceramicsImg, category: 'Shop', title: 'Ceramics & Clay', link: '/ceramics' },
  { id: 6, image: cafeImg, category: 'On-site', title: 'Clay Space Café', link: '/cafe' },
];

const PortfolioPerspectiveSlider = () => {
  return (
    <ScrollSmoothProvider>
      <CursorAndBackgroundProvider customClass='tp-magic-cursor' bgColor='#F6E58C'>
        <AnimationWrapper>
          {/* -- Begin magic cursor -- */}
          <div id="magic-cursor" className="cursor-white-bg">
            <div id="ball"></div>
          </div>

          <div id="smooth-wrapper" style={{ background: '#F6E58C' }}>
            <div id="smooth-content" style={{ background: '#F6E58C' }}>
              <main style={{ background: '#F6E58C', minHeight: '100vh' }}>
                <div className="tp-perspective-area">
                  <div className="container container-1685">
                    <div className="row">
                      <div className="col-xl-12">
                        <div className="tp-perspective-slider">
                          {claySpaceSlides.map((item, index) => (
                            <PerspectiveSlideCard key={index} item={item} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </main>
            </div>
          </div>
        </AnimationWrapper>
      </CursorAndBackgroundProvider>
    </ScrollSmoothProvider>
  );
};

export default PortfolioPerspectiveSlider;
