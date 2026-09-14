import { hasAnalyticsConsent } from '@/lib/analytics-consent';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

const tracked = new Set<string>();

function trackOnce(key: string, eventName: string, parameters: Record<string, string>) {
  if (typeof window === 'undefined' || !hasAnalyticsConsent() || typeof window.fbq !== 'function' || tracked.has(key)) return;
  window.fbq('trackCustom', eventName, parameters);
  tracked.add(key);
}

export function trackMetaViewContent(variant: string) {
  trackOnce(`view:${variant}`, 'FunnelView', { funnel_variant: variant });
}

export function trackMetaLeadStart(variant: string) {
  trackOnce(`start:${variant}`, 'LeadStart', { funnel_variant: variant });
}

export function trackMetaLead(eventId: string) {
  if (typeof window === 'undefined' || !hasAnalyticsConsent() || typeof window.fbq !== 'function') return;
  window.fbq('track', 'Lead', {}, { eventID: eventId });
}
