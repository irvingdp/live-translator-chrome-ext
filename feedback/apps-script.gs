/**
 * Receives feedback from the Bilingual Live Captions popup.
 *
 * Bound to a Google Sheet: each submission becomes a row, and an email goes to
 * RECIPIENT. Deploy as a web app (Execute as: Me, Who has access: Anyone) and
 * paste the /exec URL into FEEDBACK_ENDPOINT in src/core/feedback.ts.
 *
 * The extension posts with mode: 'no-cors', so it never reads the response;
 * the plain-text replies below are only for testing by hand.
 */

const RECIPIENT = 'irvingdp@gmail.com';
// Shared across all users; a burst beyond this is dropped, not queued.
const MAX_PER_MINUTE = 10;
const MAX_MESSAGE = 2000;
// New columns go on the end so rows already in the Sheet stay aligned.
const HEADERS = ['Received', 'Rating', 'Message', 'Email', 'Version', 'Provider', 'UI language', 'Issue'];
const ISSUES = {
  inaccurate: 'Inaccurate translation',
  delay: 'Captions lag behind',
  ui: 'Interface is hard to use',
  other: 'Other',
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply('busy');
  try {
    if (overLimit()) return reply('rate_limited');

    let data;
    try {
      data = JSON.parse(e.postData.contents);
    } catch (error) {
      return reply('bad_request');
    }

    // Since 2.2.0 the extension sends no stars, only an issue; versions before
    // it send a rating, often with no issue. Either is worth recording.
    const stars = Number(data.rating);
    const rating = stars >= 1 && stars <= 5 ? stars : '';
    const message = String(data.message || '').trim().slice(0, MAX_MESSAGE);
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email || ''))
      ? String(data.email).slice(0, 254)
      : '';
    const version = clip(data.version, 20);
    const provider = clip(data.provider, 20);
    const uiLanguage = clip(data.uiLanguage, 20);
    const issue = Object.prototype.hasOwnProperty.call(ISSUES, data.issue) ? data.issue : '';
    if (!rating && !issue) return reply('bad_request');

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    // Leading = + - @ would make Sheets treat user text as a formula.
    sheet.appendRow([new Date(), rating, safeCell(message), safeCell(email), version, provider, uiLanguage, issue]);

    const mail = {
      to: RECIPIENT,
      subject: `[Bilingual Live Captions] ${rating ? `${rating}★` : ISSUES[issue]} feedback (v${version})`,
      body: [
        `Rating: ${rating ? `${rating}/5` : '(none)'}`,
        `Issue: ${issue ? ISSUES[issue] : '(none)'}`,
        `Provider: ${provider}`,
        `UI language: ${uiLanguage}`,
        `Version: ${version}`,
        `Reply-to: ${email || '(none)'}`,
        '',
        message || '(no comment)',
      ].join('\n'),
    };
    if (email) mail.replyTo = email;
    MailApp.sendEmail(mail);
    return reply('ok');
  } finally {
    lock.releaseLock();
  }
}

/**
 * Run this once from the editor (select "authorize", press Run) and accept the
 * prompt. A web app executing as you can only use services you have granted.
 */
function authorize() {
  SpreadsheetApp.getActiveSpreadsheet().getName();
  MailApp.getRemainingDailyQuota();
}

function overLimit() {
  const cache = CacheService.getScriptCache();
  const key = `count:${Math.floor(Date.now() / 60000)}`;
  const count = Number(cache.get(key) || 0);
  if (count >= MAX_PER_MINUTE) return true;
  cache.put(key, String(count + 1), 120);
  return false;
}

function clip(value, length) {
  return String(value || '').slice(0, length);
}

function safeCell(text) {
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

function reply(text) {
  return ContentService.createTextOutput(text);
}
