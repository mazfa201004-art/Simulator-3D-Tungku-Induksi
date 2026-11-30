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
 * Pure responsive breakpoint calculator across mobile portrait (e.g. 390x844),
 * mobile landscape (e.g. 844x390 / ultrawide 1048x478), and desktop viewports.
 */
export function computeViewportProfile(params: {
  width: number;
  height: number;
  isCoarsePointer?: boolean;
  isTouchCapable?: boolean;
  userAgent?: string;
}): ViewportProfile {
  const {
    width,
    height,
    isCoarsePointer = false,
    isTouchCapable = false,
    userAgent = '',
  } = params;
  const isMobileUa = /Mobi|Android|iPhone|iPad|iPod/i.test(userAgent);
  const isTouch = isTouchCapable || isCoarsePointer || isMobileUa;
  const isLandscape = width > height;
  const isShortLandscape = isLandscape && height <= 560;
  const isCompactPortrait = !isLandscape && width <= 768;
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
 * Computes consistent responsive breakpoints across both mobile portrait and mobile landscape,
 * using visualViewport when available so dynamic mobile browser chrome resizes accurately.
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

  const width = Math.round(window.visualViewport?.width || window.innerWidth);
  const height = Math.round(window.visualViewport?.height || window.innerHeight);
  const isCoarsePointer =
    typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false;
  const isTouchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';

  return computeViewportProfile({
    width,
    height,
    isCoarsePointer,
    isTouchCapable,
    userAgent,
  });
}

/**
 * React hook tracking window & visualViewport resize / orientation change for consistent mobile sizing.
 */
export function useViewportProfile(): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() => getViewportProfile());

  useEffect(() => {
    const update = () => setProfile(getViewportProfile());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  return profile;
}
