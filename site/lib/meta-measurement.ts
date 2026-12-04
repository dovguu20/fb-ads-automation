export type MetaMeasurementBasis = 'consent' | 'ua_interest' | 'ua_ad_click' | 'none';

type AdClick = {
  country: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  fbclid: string | null;
};

// Trusted request metadata is preferred. Vinext may drop the request.cf
// property when constructing its route request, so a UA-tagged Meta click is
// a narrow fallback. A bare country field or geo query is never sufficient.
export function metaMeasurementBasis(
  requestCountry: string | undefined,
  consent: boolean,
  optedOut: boolean,
  adClick?: AdClick,
): MetaMeasurementBasis {
  if (optedOut) return 'none';
  if (consent) return 'consent';
  if (requestCountry === 'UA') return 'ua_interest';
  if (
    !requestCountry
    &&
    adClick?.country === 'UA'
    && adClick.utmSource?.toLowerCase() === 'meta'
    && adClick.utmMedium?.toLowerCase() === 'paid_social'
    && adClick.utmCampaign
    && adClick.fbclid
  ) return 'ua_ad_click';
  return 'none';
}
