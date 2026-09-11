const HEADERS = [
  'lead_id', 'created_at', 'name', 'age', 'country', 'telegram', 'experience',
  'status', 'campaign', 'creative', 'funnel', 'source',
  'quality', 'outcome', 'notes', 'reviewed_at', '_review_sync_key', '_review_sync_error'
];

function hex(bytes) {
  return bytes.map(function (value) {
    return ('0' + ((value < 0 ? value + 256 : value) & 255).toString(16)).slice(-2);
  }).join('');
}

function safeEqual(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  var result = 0;
  for (var index = 0; index < left.length; index += 1) {
    result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return result === 0;
}

function response(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return value;
  var text = String(value);
  return /^[\u0000-\u0020]*[=+\-@]/.test(text) ? "'" + text : text;
}

function doPost(event) {
  var properties = PropertiesService.getScriptProperties();
  var secret = properties.getProperty('WEBHOOK_SECRET');
  var spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!secret || !spreadsheetId) return response({ ok: false, error: 'not_configured' });

  var envelope;
  try {
    envelope = JSON.parse(event.postData.contents);
  } catch (error) {
    return response({ ok: false, error: 'invalid_json' });
  }
  var payload = String(envelope.payload || '');
  var expected = hex(Utilities.computeHmacSha256Signature(payload, secret));
  if (!safeEqual(expected, String(envelope.signature || ''))) {
    return response({ ok: false, error: 'invalid_signature' });
  }

  var lead;
  try {
    lead = JSON.parse(payload);
  } catch (error) {
    return response({ ok: false, error: 'invalid_payload' });
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = SpreadsheetApp.openById(spreadsheetId).getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
    if (lead.action === 'delete') {
      if (!lead.id || sheet.getLastRow() < 2) return response({ ok: true, deleted: false });
      var match = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1)
        .createTextFinder(String(lead.id))
        .matchEntireCell(true)
        .findNext();
      if (!match) return response({ ok: true, deleted: false });
      sheet.deleteRow(match.getRow());
      return response({ ok: true, deleted: true });
    }
    if (sheet.getLastRow() > 1) {
      var duplicate = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1)
        .createTextFinder(String(lead.id))
        .matchEntireCell(true)
        .findNext();
      if (duplicate) return response({ ok: true, duplicate: true });
    }
    sheet.appendRow([
      safeCell(lead.id), safeCell(lead.createdAt), safeCell(lead.name), safeCell(lead.age),
      safeCell(lead.country), safeCell(lead.telegram), safeCell(lead.experience),
      safeCell(lead.status), safeCell(lead.campaign), safeCell(lead.creative),
      safeCell(lead.funnel), safeCell(lead.source), 'pending', '', '', '', '', ''
    ]);
    return response({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function signedEnvelope(secret, payload) {
  return JSON.stringify({
    payload: payload,
    signature: hex(Utilities.computeHmacSha256Signature(payload, secret))
  });
}

function syncReviews() {
  var properties = PropertiesService.getScriptProperties();
  var secret = properties.getProperty('WEBHOOK_SECRET');
  var spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  var reviewUrl = properties.getProperty('REVIEW_SYNC_URL');
  if (!secret || !spreadsheetId || !reviewUrl) throw new Error('Review sync is not configured');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = SpreadsheetApp.openById(spreadsheetId).getSheets()[0];
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return;
    var rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    rows.forEach(function (row, index) {
      var leadId = String(row[0] || '').trim();
      var quality = String(row[12] || 'pending').trim().toLowerCase();
      var reviewedAt = row[15] instanceof Date ? row[15].toISOString() : String(row[15] || '').trim();
      if (!leadId || !reviewedAt) return;
      var payload = JSON.stringify({
        leadId: leadId,
        quality: quality,
        outcome: String(row[13] || '').trim(),
        notes: String(row[14] || '').trim(),
        reviewedAt: reviewedAt
      });
      var syncKey = hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, payload));
      if (String(row[16] || '') === syncKey) return;
      try {
        var result = UrlFetchApp.fetch(reviewUrl, {
          method: 'post', contentType: 'application/json', payload: signedEnvelope(secret, payload),
          muteHttpExceptions: true
        });
        var body = JSON.parse(result.getContentText());
        if (result.getResponseCode() < 200 || result.getResponseCode() >= 300 || !body.ok) {
          throw new Error(body.error || ('HTTP ' + result.getResponseCode()));
        }
        sheet.getRange(index + 2, 17, 1, 2).setValues([[syncKey, '']]);
      } catch (error) {
        sheet.getRange(index + 2, 18).setValue(String(error.message || error).slice(0, 200));
      }
    });
  } finally {
    lock.releaseLock();
  }
}
