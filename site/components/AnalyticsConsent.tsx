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

export default function AnalyticsPreferences() {
  const choice = useSyncExternalStore(subscribe, readAnalyticsConsent, () => 'denied');

  const deny = () => {
    setAnalyticsConsent('denied');
    // Reload to unload an already-loaded Pixel script after revoking consent.
    window.location.reload();
  };

  return (
    <div className="analyticsPreferences">
      <p aria-live="polite">{choice === 'granted'
        ? 'Рекламная аналитика разрешена, включая Meta Pixel.'
        : choice === 'denied'
          ? 'Рекламная аналитика отключена для новых заявок.'
          : 'Meta Pixel отключён. Ограниченную серверную оценку заявок из Украины можно отключить ниже.'}</p>
      <div className="analyticsPreferencesActions">
        <button type="button" aria-pressed={choice !== 'granted'} onClick={deny}>
          Отключить аналитику
        </button>
        <button type="button" aria-pressed={choice === 'granted'} onClick={() => setAnalyticsConsent('granted')}>
          Разрешить аналитику
        </button>
      </div>
    </div>
  );
}
