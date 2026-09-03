// export function parallaxSlider() {
//   const images: HTMLElement[] = Array.from(document.querySelectorAll<HTMLElement>('.parallax-img'));
//   const slider = document.querySelector('.parallax-sliders') as HTMLElement;
//   const sliderWrapper = document.querySelector('.parallax-slider-wrapper') as HTMLElement;
//   let sliderWidth: number;
//   let imageWidth: number;
//   let current = 0;
//   let target = 0;
//   const ease = 0.05;

//   window.addEventListener('resize', init);

//   images.forEach((img, idx) => { 
//     img.style.backgroundImage = `url(/assets/img/project-slider-img/portfolio-slider-5/port-${idx + 1}.jpg)`;
//   });

//   // Add wheel event listener
//   sliderWrapper.addEventListener('wheel', (e) => {
//     e.preventDefault();
//     target += e.deltaY * 0.5;
    
//     // Limit target to valid range
//     target = Math.max(0, target);
//     target = Math.min(sliderWidth - window.innerWidth, target);
//   });

//   function lerp(start: number, end: number, t: number): number {
//     return start * (1 - t) + end * t;
//   }

//   function setTransform(el: HTMLElement, transform: string) {
//     el.style.transform = transform;
//   }

//   function init() {
//     sliderWidth = slider.getBoundingClientRect().width;
//     imageWidth = sliderWidth / images.length;
//     document.body.style.height = `${sliderWidth - (window.innerWidth - window.innerHeight)}px`;
//   }

//   function animate() {
//     current = parseFloat(lerp(current, target, ease).toFixed(2));
//     setTransform(slider, `translateX(-${current}px)`);
//     animateImages();
//     requestAnimationFrame(animate);
//   }

//   function animateImages() {
//     const ratio = current / imageWidth;
//     let intersectionRatioValue: number;

//     images.forEach((image, idx) => {
//       intersectionRatioValue = ratio - (idx * 0.7);
//       setTransform(image, `translateX(${intersectionRatioValue * 100}px)`);
//     });
//   }
  
//   init();
//   animate();
// }
export function parallaxSlider() {
  // Check if we're in browser environment
  if (typeof window === 'undefined') return;

  // Background images plus any other element flagged for parallax drift (e.g. the
  // Home card's SVG), so foreground art separates from its frame on scroll too.
  const images: HTMLElement[] = Array.from(
    document.querySelectorAll<HTMLElement>('.parallax-img, .parallax-drift')
  );
  // Hero art (e.g. the Home SVG) that must sit centred in its card at rest and
  // only drift as you scroll away — a self-relative parallax, not the viewport-
  // relative one the cover images use.
  const heroes: HTMLElement[] = Array.from(document.querySelectorAll<HTMLElement>('.parallax-hero'));
  const slider = document.querySelector('.parallax-sliders') as HTMLElement;
  const sliderWrapper = document.querySelector('.parallax-slider-wrapper') as HTMLElement;

  // If elements don't exist, return early
  if (!slider || !sliderWrapper || (images.length === 0 && heroes.length === 0)) return;

  let sliderWidth: number;
  let current = 0;
  let target = 0;
  const ease = 0.05;
  // How far the background images drift relative to their frame. Higher = deeper
  // parallax separation between the image and the foreground. Images have ±250px
  // of overflow room (see _project-slider.scss .parallax-img), so keep offsets
  // within that budget.
  const PARALLAX_FACTOR = 0.22;
  // Gentler drift for centred hero art so it never wanders far from centre.
  const HERO_FACTOR = 0.12;
  // Screen-space X of each image's card centre when current === 0, captured at init.
  let baseCenters: number[] = [];
  // Scroll position at which hero art should read as perfectly centred (page load).
  let heroRest = 0;

  window.addEventListener('resize', init);

  // Background images are set inline on each .parallax-img (Clay Space sections).

  // Add wheel event listener only if sliderWrapper exists
  sliderWrapper.addEventListener('wheel', (e) => {
    e.preventDefault();
    target += e.deltaY * 0.5;
    
    // Limit target to valid range (need to wait for init to set sliderWidth)
    if (sliderWidth) {
      target = Math.max(0, target);
      target = Math.min(sliderWidth - window.innerWidth, target);
    }
  });

  function lerp(start: number, end: number, t: number): number {
    return start * (1 - t) + end * t;
  }

  function setTransform(el: HTMLElement, transform: string) {
    el.style.transform = transform;
  }

  function init() {
    sliderWidth = slider.getBoundingClientRect().width;
    document.body.style.height = `${sliderWidth - (window.innerWidth - window.innerHeight)}px`;
    // Capture each image's card centre in screen space at the current scroll
    // position, then normalise to current === 0 so the parallax is anchored per
    // card regardless of how many non-image cards sit between them.
    baseCenters = images.map((image) => {
      const rect = image.getBoundingClientRect();
      return rect.left + rect.width / 2 + current;
    });
    heroRest = current;
  }

  function animate() {
    current = parseFloat(lerp(current, target, ease).toFixed(2));
    setTransform(slider, `translateX(-${current}px)`);
    animateImages();
    animateHeroes();
    requestAnimationFrame(animate);
  }

  function animateHeroes() {
    heroes.forEach((hero) => {
      // Zero at rest (centred), then eases away as its card scrolls off.
      const offset = -(current - heroRest) * HERO_FACTOR;
      setTransform(hero, `translateX(${offset.toFixed(1)}px)`);
    });
  }

  function animateImages() {
    const viewportCenter = window.innerWidth / 2;

    images.forEach((image, idx) => {
      // Distance of this card's centre from the viewport centre. Drift the image
      // by a fraction of that distance so it lags the frame as the card travels.
      const cardCenter = baseCenters[idx] - current;
      const offset = (cardCenter - viewportCenter) * PARALLAX_FACTOR;
      setTransform(image, `translateX(${offset.toFixed(1)}px)`);
    });
  }

  // Initialize after a small delay to ensure DOM is ready
  setTimeout(() => {
    init();
    animate();
  }, 100);
}