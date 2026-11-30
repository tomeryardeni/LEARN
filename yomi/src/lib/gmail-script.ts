/**
 * The Google Apps Script the person pastes into script.google.com. It runs
 * inside their own Google account, so the app never holds Gmail credentials.
 */
export function gmailScript(url: string, token: string): string {
  return `/**
 * Yomi: sends new Gmail messages to your Yomi app every 10 minutes.
 * Setup: paste this file at script.google.com, choose the function "install",
 * press Run once and approve the access request.
 */
const YOMI_URL = ${JSON.stringify(url)};
const YOMI_TOKEN = ${JSON.stringify(token)};

// Which mail to send. Add Gmail search terms to narrow it, e.g. ' -label:work'.
const FILTER = '-in:sent -in:drafts -in:chats -category:social -category:forums';
const BATCH = 10;        // messages per request
const MAX_THREADS = 40;  // threads read per run
const BODY_LIMIT = 6000; // characters of each email that are sent

function install() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'syncYomi') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('syncYomi').timeBased().everyMinutes(10).create();
  syncYomi();
}

function uninstall() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'syncYomi') ScriptApp.deleteTrigger(trigger);
  });
}

function syncYomi() {
  const props = PropertiesService.getScriptProperties();
  const now = Math.floor(Date.now() / 1000);
  // First run: the last 3 days. Later runs: since the previous run, with a
  // 10 minute overlap. Yomi ignores messages it already has.
  const since = (Number(props.getProperty('lastSync')) || now - 3 * 86400) - 600;
  const me = Session.getActiveUser().getEmail().toLowerCase();

  const messages = [];
  GmailApp.search('after:' + since + ' ' + FILTER, 0, MAX_THREADS).forEach(function (thread) {
    thread.getMessages().forEach(function (message) {
      if (message.getDate().getTime() / 1000 < since) return;
      if (message.isDraft() || message.isInTrash()) return;
      if (me && message.getFrom().toLowerCase().indexOf(me) !== -1) return;
      messages.push({
        source: 'gmail',
        external_id: message.getId(),
        sender: message.getFrom(),
        subject: message.getSubject(),
        body: message.getPlainBody().slice(0, BODY_LIMIT),
        received_at: message.getDate().toISOString(),
      });
    });
  });

  for (let i = 0; i < messages.length; i += BATCH) {
    const response = UrlFetchApp.fetch(YOMI_URL, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + YOMI_TOKEN },
      payload: JSON.stringify({ messages: messages.slice(i, i + BATCH) }),
      muteHttpExceptions: true,
    });
    if (response.getResponseCode() >= 300) {
      throw new Error('Yomi answered ' + response.getResponseCode() + ': ' + response.getContentText().slice(0, 200));
    }
  }
  props.setProperty('lastSync', String(now));
}
`;
}
