/**
 * 아르카디아 체스 연대기 — 구글 시트 연동 웹앱 (Google Apps Script)
 *
 * 사용법
 * 1) 이 스크립트를 비공개 스프레드시트에 연결합니다. (시트 → 확장 프로그램 → Apps Script)
 * 2) 아래 코드를 그대로 붙여넣고 저장합니다.
 * 3) 배포 → 새 배포 → 유형 '웹 앱', 실행 '나', 액세스 '모든 사용자'로 배포합니다.
 * 4) 나온 웹 앱 URL(.../exec)을 앱의 '시트 연결' 화면에 붙여넣습니다.
 *
 * 탭은 처음 호출될 때 자동으로 만들어집니다.
 *  - games    : 대국 기록 + 모봉 코칭 요청/피드백
 *  - progress : 지역 정복/훈련소 진행도 + 지역별 난이도
 *
 * 이 파일에는 시트 ID, 이메일, 전화번호 같은 개인정보가 들어가지 않습니다.
 */

var GAMES_SHEET = 'games';
var PROGRESS_SHEET = 'progress';

var GAMES_HEADERS = [
  'id', 'date', 'mode', 'result', 'moves_count', 'shield_count',
  'pgn', 'final_fen', 'coach_status', 'coach_feedback', 'created_at', 'updated_at'
];

var PROGRESS_HEADERS = ['id', 'date', 'chapters', 'dojo', 'levels', 'updated_at'];

/* ---------------------------------------------------------------- web entry */

function doGet(e) {
  try {
    var p = (e && e.parameter) ? e.parameter : {};
    var payload = {};
    if (p.payload) {
      try { payload = JSON.parse(p.payload); } catch (err) { payload = {}; }
    }
    var req = {};
    for (var k in payload) req[k] = payload[k];
    req.action = p.action || payload.action || 'ping';
    return jsonOut_(handle_(req));
  } catch (err) {
    return jsonOut_({ ok: false, error: String((err && err.message) || err) });
  }
}

function doPost(e) {
  try {
    var req = {};
    if (e && e.postData && e.postData.contents) {
      try { req = JSON.parse(e.postData.contents); } catch (err) { req = {}; }
    }
    if (!req.action && e && e.parameter && e.parameter.payload) {
      try { req = JSON.parse(e.parameter.payload); } catch (err) {}
    }
    return jsonOut_(handle_(req));
  } catch (err) {
    return jsonOut_({ ok: false, error: String((err && err.message) || err) });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function handle_(req) {
  var action = String((req && req.action) || 'ping');
  if (action === 'ping') return ping_();
  if (action === 'saveGame') return saveGame_(req.game || req);
  if (action === 'saveProgress') return saveProgress_(req);
  if (action === 'progress') return readProgress_();
  if (action === 'notes') return readNotes_(req.limit);
  if (action === 'queue') return readQueue_();
  return { ok: false, error: 'unknown action: ' + action };
}

/* ------------------------------------------------------------------- ping */

function ping_() {
  var games = sheet_(GAMES_SHEET, GAMES_HEADERS);
  var progress = progressSheet_();
  return {
    ok: true,
    app: 'arcadia-chess',
    version: 1,
    time: new Date().toISOString(),
    counts: {
      games: Math.max(0, games.getLastRow() - 1),
      progress: Math.max(0, progress.getLastRow() - 1)
    }
  };
}

/* ----------------------------------------------------------------- sheets */

function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function sheet_(name, headers) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  var head = sh.getRange(1, 1, 1, headers.length).getValues()[0];
  var empty = true;
  for (var i = 0; i < head.length; i++) {
    if (String(head[i]).trim() !== '') { empty = false; break; }
  }
  if (empty) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function rows_(name, headers) {
  var sh = (name === PROGRESS_SHEET) ? progressSheet_() : sheet_(name, headers);
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, headers.length).getValues();
}

/* progress 탭은 예전 5열(id,date,chapters,dojo,updated_at) 시트도 쓸 수 있게
 * levels 열을 자동으로 끼워 넣는다. (기존 행은 그대로 보존) */
function progressSheet_() {
  var sh = sheet_(PROGRESS_SHEET, PROGRESS_HEADERS);
  var width = PROGRESS_HEADERS.length;
  if (typeof sh.getLastColumn === 'function') width = Math.max(sh.getLastColumn(), width);
  var head = sh.getRange(1, 1, 1, width).getValues()[0].map(function (v) { return String(v).trim(); });
  if (head.indexOf('levels') < 0 && typeof sh.insertColumnBefore === 'function') {
    var at = head.indexOf('updated_at');
    if (at < 0) at = 4;
    sh.insertColumnBefore(at + 1);
    sh.getRange(1, at + 1).setValue('levels').setFontWeight('bold');
  }
  return sh;
}

/* --------------------------------------------------------------- saveGame */

function saveGame_(g) {
  if (!g || !g.id) return { ok: false, error: 'game.id required' };

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_(GAMES_SHEET, GAMES_HEADERS);
    var last = sh.getLastRow();
    var ids = [];
    if (last >= 2) {
      ids = sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); });
    }
    var now = new Date().toISOString();
    var rec = [
      String(g.id),
      g.date || now,
      String(g.mode || ''),
      String(g.result || ''),
      Number(g.moves_count || 0),
      Number(g.shield_count || 0),
      String(g.pgn || ''),
      String(g.final_fen || ''),
      String(g.coach_status || 'requested'),
      String(g.coach_feedback || ''),
      g.created_at || now,
      now
    ];

    var idx = ids.indexOf(String(g.id));
    if (idx >= 0) {
      var row = idx + 2;
      var prev = sh.getRange(row, 1, 1, GAMES_HEADERS.length).getValues()[0];
      if (String(prev[9] || '') !== '') rec[9] = prev[9];
      if (String(prev[8] || '') === 'done') rec[8] = 'done';
      if (String(prev[10] || '') !== '') rec[10] = prev[10];
      sh.getRange(row, 1, 1, GAMES_HEADERS.length).setValues([rec]);
      return { ok: true, updated: true, id: String(g.id), coach_status: rec[8] };
    }

    sh.appendRow(rec);
    return { ok: true, created: true, id: String(g.id), coach_status: rec[8] };
  } finally {
    lock.releaseLock();
  }
}

/* ----------------------------------------------------------- saveProgress */

function saveProgress_(req) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = progressSheet_();
    var rows = rows_(PROGRESS_SHEET, PROGRESS_HEADERS);
    var rowIdx = -1, prev = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) === 'shared') { rowIdx = i + 2; prev = rows[i]; break; }
    }

    var chapters = mergeIds_(splitIds_(prev ? prev[2] : ''), req.chapters || []);
    var dojo = mergeIds_(splitIds_(prev ? prev[3] : ''), req.dojo || []);
    var levels = mergeLevels_(prev ? prev[4] : '', req.levels);
    var now = new Date().toISOString();
    var rec = ['shared', (prev && prev[1]) ? prev[1] : now, chapters.join(','), dojo.join(','), levels, now];

    if (rowIdx > 0) sh.getRange(rowIdx, 1, 1, PROGRESS_HEADERS.length).setValues([rec]);
    else sh.appendRow(rec);

    return {
      ok: true,
      progress: {
        chapters: chapters.map(function (v) { return Number(v); }),
        dojo: dojo,
        levels: JSON.parse(levels || '{}')
      }
    };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------ readProgress */

function readProgress_() {
  var rows = rows_(PROGRESS_SHEET, PROGRESS_HEADERS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === 'shared') {
      return {
        ok: true,
        progress: {
          chapters: splitIds_(rows[i][2]).map(function (v) { return Number(v); }),
          dojo: splitIds_(rows[i][3]),
          levels: parseLevels_(rows[i][4])
        }
      };
    }
  }
  return { ok: true, progress: { chapters: [], dojo: [], levels: {} } };
}

/* ----------------------------------------------------------------- notes */

function readNotes_(limit) {
  var max = Math.max(1, Math.min(50, Number(limit || 12)));
  var rows = rows_(GAMES_SHEET, GAMES_HEADERS);
  var done = [], queue = 0;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r[0]) continue;
    var status = String(r[8] || '');
    var feedback = String(r[9] || '');
    if (feedback !== '' || status === 'done') {
      done.push({
        id: String(r[0]),
        date: String(r[1] || ''),
        mode: String(r[2] || ''),
        result: String(r[3] || ''),
        moves_count: Number(r[4] || 0),
        shield_count: Number(r[5] || 0),
        coach_feedback: feedback
      });
    } else if (status === 'requested') {
      queue++;
    }
  }

  done.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  return { ok: true, games: done.slice(0, max), queue_count: queue };
}

/* ----------------------------------------------------------------- queue */

function readQueue_() {
  var rows = rows_(GAMES_SHEET, GAMES_HEADERS);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r[0]) continue;
    if (String(r[8] || '') !== 'requested') continue;
    if (String(r[9] || '') !== '') continue;
    out.push({
      id: String(r[0]),
      date: String(r[1] || ''),
      mode: String(r[2] || ''),
      result: String(r[3] || ''),
      moves_count: Number(r[4] || 0),
      shield_count: Number(r[5] || 0),
      pgn: String(r[6] || ''),
      final_fen: String(r[7] || '')
    });
  }
  out.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  return { ok: true, games: out, count: out.length };
}

/* ---------------------------------------------------------------- helpers */

function splitIds_(v) {
  return String(v || '')
    .split(',')
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return s !== ''; });
}

function mergeIds_(base, incoming) {
  var out = base.slice();
  for (var i = 0; i < incoming.length; i++) {
    var v = String(incoming[i]).trim();
    if (v === '') continue;
    if (out.indexOf(v) < 0) out.push(v);
  }
  return out;
}

/* 지역별 난이도: {"1":3,"6":1} 처럼 저장. 1~8 밖의 값은 버린다. */
function parseLevels_(raw) {
  var out = {};
  if (!raw) return out;
  var src;
  try { src = JSON.parse(String(raw)); } catch (e) { return out; }
  if (!src || typeof src !== 'object') return out;
  for (var k in src) {
    var n = Number(src[k]);
    if (!isFinite(n)) continue;
    n = Math.round(n);
    if (n < 1 || n > 8) continue;
    out[String(k)] = n;
  }
  return out;
}

function mergeLevels_(prevRaw, incoming) {
  var out = parseLevels_(prevRaw);
  if (incoming && typeof incoming === 'object') {
    for (var k in incoming) {
      var n = Number(incoming[k]);
      if (!isFinite(n)) continue;
      n = Math.round(n);
      if (n < 1 || n > 8) continue;
      out[String(k)] = n;
    }
  }
  return JSON.stringify(out);
}
