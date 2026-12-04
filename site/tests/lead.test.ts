import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeTelegram, validateLead } from '../lib/lead.ts';

const valid = {
  name: 'Анна',
  age: 21,
  country: 'UA',
  telegram: '@anna_test',
  experience: 'none',
  adultConfirmed: true,
  privacyConsent: true,
  analyticsConsent: true,
  landingVariant: 'f4-b',
};

test('normalizes common Telegram links', () => {
  assert.equal(normalizeTelegram('https://t.me/anna_test/'), 'anna_test');
  assert.equal(normalizeTelegram('t.me/anna_test'), 'anna_test');
  assert.equal(normalizeTelegram('@anna_test?start=1'), 'anna_test');
  assert.equal(normalizeTelegram('https://www.t.me/anna_test#bio'), 'anna_test');
});

test('accepts a valid adult lead from an allowed country', () => {
  const result = validateLead(valid);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.telegram, 'anna_test');
    assert.equal(result.data.analyticsConsent, true);
  }
});

test('analytics permission is optional and defaults to off', () => {
  const result = validateLead({ ...valid, analyticsConsent: undefined });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.analyticsConsent, false);
    assert.equal(result.data.metaMeasurementOptOut, false);
  }
});

test('explicit measurement refusal is carried to the server', () => {
  const result = validateLead({ ...valid, analyticsConsent: false, metaMeasurementOptOut: true });
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.data.metaMeasurementOptOut, true);
});

test('preserves long Meta click IDs while bounding ordinary UTM fields', () => {
  const clickId = 'IwAR' + 'a'.repeat(252);
  const result = validateLead({ ...valid, fbclid: clickId, utmCampaign: 'x'.repeat(256) });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.fbclid, clickId);
    assert.equal(result.data.utmCampaign?.length, 160);
  }
});

test('rejects unsupported geographies and invalid fields precisely', () => {
  assert.deepEqual(validateLead({ ...valid, country: 'RU' }), { ok: false, error: 'unsupported_country' });
  assert.deepEqual(validateLead({ ...valid, age: 17 }), { ok: false, error: 'invalid_age' });
  assert.deepEqual(validateLead({ ...valid, telegram: 'bad!' }), { ok: false, error: 'invalid_telegram' });
  assert.deepEqual(validateLead({ ...valid, website: 'bot' }), { ok: false, error: 'spam_detected' });
});
