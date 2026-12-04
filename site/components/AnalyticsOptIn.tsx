'use client';

import { useSyncExternalStore } from 'react';
import {
  ANALYTICS_CONSENT_EVENT,
  readAnalyticsConsent,
  setAnalyticsConsent,
} from '@/lib/analytics-consent';

function subscribe(callback: () => void) {
  window.addEventListener(ANALYTICS_CONSENT_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(ANALYTICS_CONSENT_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export default function AnalyticsOptIn() {
  const choice = useSyncExternalStore(subscribe, readAnalyticsConsent, () => null);

  return (
    <label className="legal-consent analytics-opt-in">
      <input
        name="analyticsConsent"
        type="checkbox"
        checked={choice === 'granted'}
        onChange={(event) => setAnalyticsConsent(event.currentTarget.checked ? 'granted' : 'denied')}
      />
      <span>Разрешаю Meta Pixel и передачу события о заявке в Meta для оценки рекламы. Необязательно — без этого заявка тоже отправится.</span>
    </label>
  );
}
