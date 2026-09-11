import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../integrations/google-sheets/Code.gs', import.meta.url), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context);

const safeCell = (context as { safeCell: (value: unknown) => unknown }).safeCell;

test('neutralizes spreadsheet formulas including leading control characters', () => {
  for (const value of ['=IMPORTXML("https://example.invalid")', '+1+1', '-2+3', '@SUM(A1:A2)', '\t=1+1', '\n+cmd']) {
    assert.equal(safeCell(value), `'${value}`);
  }
});

test('preserves ordinary text and numeric values', () => {
  assert.equal(safeCell('Anna'), 'Anna');
  assert.equal(safeCell('  Anna'), '  Anna');
  assert.equal(safeCell(21), 21);
  assert.equal(safeCell(null), '');
});
