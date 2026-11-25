import { useState, useEffect } from 'react';

export interface ViewportProfile {
  width: number;
  height: number;
  isTouch: boolean;
  isShortLandscape: boolean;
  isCompactPortrait: boolean;
  isMobile: boolean;
}

/**
 * Computes consistent responsive breakpoints across both mobile portrait (e.g. 390x844)
 * and mobile landscape (e.g. 844x390 / 667x375), preventing desktop UI from overflowing phones.
 */
export function getViewportProfile(): ViewportProfile {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      isTouch: false,
      isShortLandscape: false,
      isCompactPortrait: false,
      isMobile: false,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isCoarsePointer =
    typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false;
  const isMobileUa =
    typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || isCoarsePointer || isMobileUa;
  const isShortLandscape = height <= 520 && width <= 980;
  const isCompactPortrait = width <= 768 && height > 520;
  const isMobile = isShortLandscape || isCompactPortrait || isMobileUa || (isCoarsePointer && width <= 1024);

  return {
    width,
    height,
    isTouch,
    isShortLandscape,
    isCompactPortrait,
    isMobile,
  };
}

/**
 * React hook tracking window resize / orientation change for consistent mobile sizing across HUD and modals.
 */
export function useViewportProfile(): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() => getViewportProfile());

  useEffect(() => {
    const update = () => setProfile(getViewportProfile());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return profile;
}
