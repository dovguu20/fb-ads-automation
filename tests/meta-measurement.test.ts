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

test('prior refusal wins even for Ukraine and prior consent', () => {
  assert.equal(metaMeasurementBasis('UA', true, true), 'none');
  assert.equal(metaMeasurementBasis('UA', false, true), 'none');
});

test('explicit consent remains available outside Ukraine', () => {
  assert.equal(metaMeasurementBasis('PL', true, false), 'consent');
});
