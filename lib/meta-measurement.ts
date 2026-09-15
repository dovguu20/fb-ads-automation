export type MetaMeasurementBasis = 'consent' | 'ua_interest' | 'none';

// The request country must come from Cloudflare's trusted request.cf metadata,
// not a visitor-controlled form field, query string, or HTTP header.
export function metaMeasurementBasis(
  requestCountry: string | undefined,
  consent: boolean,
  optedOut: boolean,
): MetaMeasurementBasis {
  if (optedOut) return 'none';
  if (consent) return 'consent';
  return requestCountry === 'UA' ? 'ua_interest' : 'none';
}
