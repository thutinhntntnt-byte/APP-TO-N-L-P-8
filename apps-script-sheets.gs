const SPREADSHEET_ID = '1TiCET5_mIkc3IIWI7YTcWONz76AenlSFOKGj8-KwWkQ';
const SHEET_NAME = 'KET QUA';
const HEADERS = ['Thời gian', 'Mã bản ghi', 'Họ và tên', 'Lớp', 'Hoạt động', 'Chương / Bài', 'Điểm', 'Chi tiết'];

function getSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const expectedToken = PropertiesService.getScriptProperties().getProperty('SHEETS_TOKEN');
    const data = JSON.parse(e && e.postData && e.postData.contents ? e.postData.contents : '{}');

    if (!expectedToken || !data || data.token !== expectedToken) {
      return jsonOut_({ ok: false, error: 'Unauthorized' });
    }

    const student = String(data.student || '').trim();
    const className = String(data.className || '').trim();
    if (!student || !className) {
      return jsonOut_({ ok: false, error: 'Missing student or className' });
    }

    const sheet = getSheet_();
    const recordId = String(data.id || '').trim();

    if (recordId && sheet.getLastRow() > 1) {
      const existingIds = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues();
      for (let i = 0; i < existingIds.length; i++) {
        if (String(existingIds[i][0]) === recordId) {
          return jsonOut_({ ok: true, duplicate: true });
        }
      }
    }

    const time = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    const activity = String(data.activity || 'Ôn luyện').trim();
    const topic = data.title
      ? String(data.title)
      : (data.chapter ? 'Chương ' + data.chapter : '');
    const score = (data.score === '' || data.score === null || data.score === undefined)
      ? ''
      : Number(data.score);
    const details = String(data.details || '');

    sheet.appendRow([time, recordId, student, className, activity, topic, score, details]);
    return jsonOut_({ ok: true });
  } catch (err) {
    return jsonOut_({ ok: false, error: 'Server error' });
  } finally {
    lock.releaseLock();
  }
}
