import { useEffect, useState } from 'react';
import { useGameStore } from './store';

export interface MobileEnvironment {
  isTouchDevice: boolean;
  isMobileViewport: boolean;
  isPortrait: boolean;
  showTouchControls: boolean;
  showRotateOverlay: boolean;
  viewportHeight: number;
  viewportWidth: number;
}

interface NavigatorWithUAData extends Navigator {
  userAgentData?: {
    mobile?: boolean;
  };
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;

  const nav = navigator as NavigatorWithUAData;
  const ua = navigator.userAgent || '';

  // 1. Explicit mobile/tablet user agents (Android, iPhone, iPad, iPod, etc.)
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet|Silk|Kindle/i.test(
    ua
  );
  if (isMobileUA) return true;

  // 2. Client Hints mobile flag (Chromium on phones)
  if (nav.userAgentData?.mobile === true) return true;

  // 3. iPadOS 13+ reports Macintosh UA with multi-touch support (desktop Macs have maxTouchPoints === 0)
  const isIpadOS =
    /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  if (isIpadOS) return true;

  // 4. Desktop OS check: Windows, macOS (non-iPad), Linux desktop, ChromeOS are PCs — never show mobile controllers
  const isDesktopOS = /Windows NT|Win64|Win32|WOW64|Macintosh|Mac OS X|X11|Linux x86_64|CrOS/i.test(ua);
  if (isDesktopOS) return false;

  // 5. Fallback for uncommon mobile browsers: coarse pointer with no hover capability and touch points
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return coarse && noHover && hasTouch;
}

export async function requestLandscapeOrientation(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen().catch(() => {});
      }
    }
  } catch {
    // Fullscreen restricted by browser — continue gracefully
  }

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Screen Orientation API restricted on some mobile browsers — rely on rotate overlay
  }
}

export function useMobileDevice(): MobileEnvironment {
  const touchMode = useGameStore((s) => s.touchControlsMode);

  const [metrics, setMetrics] = useState(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 720;
    return {
      isTouchDevice: detectMobileDevice(),
      width: w,
      height: h,
    };
  });

  useEffect(() => {
    const update = () => {
      setMetrics({
        isTouchDevice: detectMobileDevice(),
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    const onOrientationChange = () => {
      // Mobile browsers sometimes report updated innerWidth/innerHeight after a short tick
      update();
      window.setTimeout(update, 120);
      window.setTimeout(update, 300);
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', onOrientationChange);
    screen.orientation?.addEventListener?.('change', onOrientationChange);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', onOrientationChange);
      screen.orientation?.removeEventListener?.('change', onOrientationChange);
    };
  }, []);

  const isPortrait = metrics.height > metrics.width;
  const isMobileViewport = metrics.isTouchDevice;

  // Strictly mobile/tablet only: PCs never show mobile joystick or touch buttons
  const showTouchControls = metrics.isTouchDevice && touchMode !== 'off';

  // Show rotate overlay on real mobile/tablet devices in portrait orientation
  const showRotateOverlay = metrics.isTouchDevice && isPortrait;

  return {
    isTouchDevice: metrics.isTouchDevice,
    isMobileViewport,
    isPortrait,
    showTouchControls,
    showRotateOverlay,
    viewportHeight: metrics.height,
    viewportWidth: metrics.width,
  };
}
