import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../integrations/google-sheets/Code.gs', import.meta.url), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context);

const safeCell = (context as { safeCell: (value: unknown) => unknown }).safeCell;

class MockSheet {
  rows: unknown[][] = [];
  hidden = false;
  readonly name: string;

  constructor(name: string) { this.name = name; }

  getName() { return this.name; }
  getLastRow() { return this.rows.length; }
  appendRow(row: unknown[]) { this.rows.push([...row]); }
  deleteRow(row: number) { this.rows.splice(row - 1, 1); }
  hideSheet() { this.hidden = true; }
  getRange(row: number, column: number, rowCount: number) {
    return {
      createTextFinder: (needle: string) => ({
        matchEntireCell: () => ({
          findNext: () => {
            const offset = this.rows.slice(row - 1, row - 1 + rowCount)
              .findIndex((candidate) => String(candidate[column - 1]) === needle);
            return offset < 0 ? null : { getRow: () => row + offset };
          },
        }),
      }),
    };
  }
}

class MockSpreadsheet {
  sheets = [new MockSheet('Leads')];

  getSheets() { return this.sheets; }
  getSheetByName(name: string) { return this.sheets.find((sheet) => sheet.name === name) || null; }
  insertSheet(name: string, index?: number) {
    const sheet = new MockSheet(name);
    if (typeof index === 'number') this.sheets.splice(index, 0, sheet);
    else this.sheets.push(sheet);
    return sheet;
  }
}

function createWebhookHarness() {
  const spreadsheet = new MockSpreadsheet();
  const webhookContext = vm.createContext({
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput(text: string) {
        return { text, setMimeType() { return this; } };
      },
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) => key === 'WEBHOOK_SECRET' ? 'secret' : key === 'SPREADSHEET_ID' ? 'sheet-id' : '',
      }),
    },
    SpreadsheetApp: { openById: () => spreadsheet },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (_algorithm: string, value: string) => [...String(value)].map((character) => character.charCodeAt(0)),
      computeHmacSha256Signature: () => [1],
    },
  });
  vm.runInContext(source, webhookContext);
  const doPost = (webhookContext as { doPost: (event: unknown) => { text: string } }).doPost;
  const send = (lead: Record<string, unknown>) => {
    const payload = JSON.stringify(lead);
    return JSON.parse(doPost({ postData: { contents: JSON.stringify({ payload, signature: '01' }) } }).text);
  };
  return { spreadsheet, send };
}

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

test('a deletion tombstone suppresses a delayed Google Sheets delivery', () => {
  const { spreadsheet, send } = createWebhookHarness();
  assert.deepEqual(send({ action: 'delete', id: 'lead-123' }), { ok: true, deleted: false, tombstoned: true });
  assert.deepEqual(send({ id: 'lead-123', name: 'Anna' }), { ok: true, suppressed: true });

  const leadSheet = spreadsheet.getSheetByName('Leads');
  const deletionSheet = spreadsheet.getSheetByName('_deleted_leads');
  assert.equal(leadSheet?.rows.length, 1);
  assert.equal(deletionSheet?.rows.length, 2);
  assert.equal(deletionSheet?.hidden, true);
  assert.notEqual(deletionSheet?.rows[1][0], 'lead-123');
});
