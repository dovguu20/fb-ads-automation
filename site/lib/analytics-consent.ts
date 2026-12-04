export const ANALYTICS_CONSENT_KEY = 'ea_analytics_consent';
export const ANALYTICS_CONSENT_EVENT = 'ea:analytics-consent';

export type AnalyticsConsent = 'granted' | 'denied' | null;

export function readAnalyticsConsent(): AnalyticsConsent {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent() {
  return readAnalyticsConsent() === 'granted';
}

export function setAnalyticsConsent(value: Exclude<AnalyticsConsent, null>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, value);
    window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_EVENT, { detail: value }));
  } catch {
    // Fail closed when browser storage is unavailable.
  }
}
