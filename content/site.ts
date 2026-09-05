export const siteConfig = {
  brand: 'Studio Models',
  domain: 'models.voltquay.com',
  applicationReplyChannel: 'Telegram',
  minimumAge: 18,
  launchVariant: 'foundation-v1',
  offerStatus: 'draft' as const,
  missingBeforePublicLaunch: [
    'final brand name',
    'exact responsibilities and workload',
    'compensation model and payout schedule',
    'recruiter Telegram destination',
    'privacy controller contact',
    'Meta Business, Page, ad account and dataset access',
  ],
};

export const countries = [
  ['UA', 'Україна / Ukraine'], ['MD', 'Молдова / Moldova'], ['RO', 'Румунія / România'],
  ['PL', 'Польща / Polska'], ['CZ', 'Чехія / Česko'], ['SK', 'Словаччина / Slovensko'],
  ['HU', 'Угорщина / Magyarország'], ['BG', 'Болгарія / България'], ['LT', 'Литва / Lietuva'],
  ['LV', 'Латвія / Latvija'], ['EE', 'Естонія / Eesti'], ['DE', 'Німеччина / Deutschland'],
  ['AT', 'Австрія / Österreich'], ['NL', 'Нідерланди / Nederland'], ['BE', 'Бельгія / België'],
  ['FR', 'Франція / France'], ['ES', 'Іспанія / España'], ['PT', 'Португалія / Portugal'],
  ['IT', 'Італія / Italia'], ['IE', 'Ірландія / Ireland'], ['DK', 'Данія / Danmark'],
  ['SE', 'Швеція / Sverige'], ['FI', 'Фінляндія / Suomi'], ['NO', 'Норвегія / Norge'],
  ['HR', 'Хорватія / Hrvatska'], ['SI', 'Словенія / Slovenija'], ['GR', 'Греція / Ελλάδα'],
  ['CY', 'Кіпр / Cyprus'], ['CH', 'Швейцарія / Schweiz'], ['GB', 'Велика Британія / United Kingdom'],
] as const;
