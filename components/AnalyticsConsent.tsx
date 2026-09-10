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

export default function AnalyticsConsentBanner() {
  const choice = useSyncExternalStore(subscribe, readAnalyticsConsent, () => 'denied');
  if (choice) return null;

  return (
    <aside className="analyticsConsent" role="dialog" aria-label="Настройки рекламной аналитики">
      <div>
        <strong>Рекламная аналитика</strong>
        <p>Можно разрешить Meta Pixel для измерения рекламы. Заявку можно отправить и без аналитики.</p>
      </div>
      <div className="analyticsConsentActions">
        <button type="button" onClick={() => setAnalyticsConsent('denied')}>
          Только необходимые
        </button>
        <button type="button" className="analyticsConsentAccept" onClick={() => setAnalyticsConsent('granted')}>
          Разрешить аналитику
        </button>
      </div>
    </aside>
  );
}
