'use client';

import { useEffect } from 'react';
import { ANALYTICS_CONSENT_EVENT, hasAnalyticsConsent } from '@/lib/analytics-consent';
import { trackMetaLeadStart, trackMetaViewContent } from '@/lib/meta';

const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || '';

export default function MetaPixel() {
  useEffect(() => {
    if (!/^\d+$/.test(META_PIXEL_ID)) return;
    let active = true;

    const load = () => {
      if (!active || !hasAnalyticsConsent()) return;
      if (!window.fbq) {
        type PixelQueue = ((...args: unknown[]) => void) & {
          callMethod?: (...args: unknown[]) => void;
          queue: unknown[][];
          loaded: boolean;
          version: string;
        };
        const fbq = function (...args: unknown[]) {
          if (fbq.callMethod) fbq.callMethod(...args);
          else fbq.queue.push(args);
        } as PixelQueue;
        fbq.queue = [];
        fbq.loaded = true;
        fbq.version = '2.0';
        window.fbq = fbq;
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(script);
        fbq('init', META_PIXEL_ID);
        fbq('track', 'PageView');
      }
      trackMetaViewContent(window.location.pathname.split('/').filter(Boolean).pop() || 'home');
    };

    const onFocus = (event: FocusEvent) => {
      if (!hasAnalyticsConsent()) return;
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('form')) return;
      trackMetaLeadStart(window.location.pathname.split('/').filter(Boolean).pop() || 'home');
    };
    const onConsent = () => load();

    load();
    document.addEventListener('focusin', onFocus);
    window.addEventListener(ANALYTICS_CONSENT_EVENT, onConsent);
    return () => {
      active = false;
      document.removeEventListener('focusin', onFocus);
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, onConsent);
    };
  }, []);
  return null;
}
