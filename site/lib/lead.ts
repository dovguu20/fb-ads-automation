export const allowedCountries = new Set([
  'UA', 'MD', 'RO', 'PL', 'CZ', 'SK', 'HU', 'BG', 'LT', 'LV', 'EE',
  'DE', 'AT', 'NL', 'BE', 'FR', 'ES', 'PT', 'IT', 'IE', 'DK', 'SE',
  'FI', 'NO', 'IS', 'HR', 'SI', 'GR', 'CY', 'MT', 'LU', 'CH', 'GB',
]);

export type LeadInput = {
  name?: unknown;
  age?: unknown;
  country?: unknown;
  telegram?: unknown;
  instagram?: unknown;
  experience?: unknown;
  message?: unknown;
  language?: unknown;
  adultConfirmed?: unknown;
  privacyConsent?: unknown;
  analyticsConsent?: unknown;
  metaMeasurementOptOut?: unknown;
  website?: unknown;
  utmSource?: unknown;
  utmMedium?: unknown;
  utmCampaign?: unknown;
  utmContent?: unknown;
  utmTerm?: unknown;
  fbclid?: unknown;
  landingVariant?: unknown;
};

export type ValidLead = {
  name: string;
  age: number;
  country: string;
  telegram: string;
  instagram: string | null;
  experience: string;
  message: string | null;
  language: string;
  analyticsConsent: boolean;
  metaMeasurementOptOut: boolean;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  fbclid: string | null;
  landingVariant: string;
};

function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

function cleanTracking(value: unknown, max = 160) {
  const normalized = clean(value, max);
  return normalized || null;
}

export function normalizeTelegram(value: unknown) {
  return clean(value, 80)
    .replace(/^(?:https?:\/\/)?(?:www\.)?t\.me\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')
    .toLowerCase();
}

export function validateLead(input: LeadInput): { ok: true; data: ValidLead } | { ok: false; error: string } {
  if (clean(input.website, 20)) return { ok: false, error: 'spam_detected' };

  const name = clean(input.name, 80);
  const age = Number(input.age);
  const country = clean(input.country, 2).toUpperCase();
  const telegram = normalizeTelegram(input.telegram);
  const instagram = clean(input.instagram, 80).replace(/^@/, '') || null;
  const experience = clean(input.experience, 32);
  const message = clean(input.message, 600) || null;
  const language = clean(input.language, 5).toLowerCase() || 'uk';

  if (name.length < 2) return { ok: false, error: 'invalid_name' };
  if (!Number.isInteger(age) || age < 18 || age > 99) return { ok: false, error: 'invalid_age' };
  if (input.adultConfirmed !== true) return { ok: false, error: 'adult_confirmation_required' };
  if (input.privacyConsent !== true) return { ok: false, error: 'privacy_consent_required' };
  if (!allowedCountries.has(country)) return { ok: false, error: 'unsupported_country' };
  if (!/^[a-zA-Z0-9_]{5,32}$/.test(telegram)) return { ok: false, error: 'invalid_telegram' };
  if (instagram && !/^[a-zA-Z0-9._]{1,30}$/.test(instagram)) return { ok: false, error: 'invalid_instagram' };
  if (!['none', 'beginner', 'creator', 'professional'].includes(experience)) {
    return { ok: false, error: 'invalid_experience' };
  }

  return {
    ok: true,
    data: {
      name,
      age,
      country,
      telegram,
      instagram,
      experience,
      message,
      language,
      analyticsConsent: input.analyticsConsent === true,
      metaMeasurementOptOut: input.metaMeasurementOptOut === true,
      utmSource: cleanTracking(input.utmSource),
      utmMedium: cleanTracking(input.utmMedium),
      utmCampaign: cleanTracking(input.utmCampaign),
      utmContent: cleanTracking(input.utmContent),
      utmTerm: cleanTracking(input.utmTerm),
      // Meta click IDs may exceed the UTM field limit; truncation makes fbc
      // unusable for matching the website Lead to the original ad click.
      fbclid: cleanTracking(input.fbclid, 2048),
      landingVariant: clean(input.landingVariant, 40) || 'foundation-v1',
    },
  };
}
