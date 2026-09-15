import assert from 'node:assert/strict';
import test from 'node:test';
import { metaMeasurementBasis } from '../lib/meta-measurement.ts';

test('Ukraine request without Pixel consent uses server-only measurement', () => {
  assert.equal(metaMeasurementBasis('UA', false, false), 'ua_interest');
});

test('self-reported geography is not used when request country is unknown', () => {
  assert.equal(metaMeasurementBasis(undefined, false, false), 'none');
  assert.equal(metaMeasurementBasis('PL', false, false), 'none');
});

const uaMetaClick = {
  country: 'UA',
  utmSource: 'meta',
  utmMedium: 'paid_social',
  utmCampaign: 'EA-R08-C01',
  fbclid: 'click-id',
};

test('UA Meta campaign click fills a missing route country', () => {
  assert.equal(metaMeasurementBasis(undefined, false, false, uaMetaClick), 'ua_ad_click');
  assert.equal(metaMeasurementBasis('PL', false, false, uaMetaClick), 'none');
});

test('country alone or an untracked campaign cannot trigger the fallback', () => {
  assert.equal(metaMeasurementBasis(undefined, false, false, { ...uaMetaClick, fbclid: null }), 'none');
  assert.equal(metaMeasurementBasis(undefined, false, false, { ...uaMetaClick, utmSource: 'direct' }), 'none');
  assert.equal(metaMeasurementBasis(undefined, false, false, { ...uaMetaClick, country: 'PL' }), 'none');
});

test('prior refusal wins even for Ukraine and prior consent', () => {
  assert.equal(metaMeasurementBasis('UA', true, true), 'none');
  assert.equal(metaMeasurementBasis('UA', false, true), 'none');
  assert.equal(metaMeasurementBasis(undefined, false, true, uaMetaClick), 'none');
});

test('explicit consent remains available outside Ukraine', () => {
  assert.equal(metaMeasurementBasis('PL', true, false), 'consent');
});
