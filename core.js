/* حافظ — منطق التتبع (بدون DOM) — Hafiz contributors */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HafizCore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // عدد آيات كل سورة (١١٤) — المجموع ٦٢٣٦
  var AYAHS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,
    112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,
    38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,
    40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,
    4,7,3,6,3,5,4,5,6];

  var SURAH_NAMES = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس',
    'هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور',
    'الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص',
    'الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات',
    'الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون',
    'التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان',
    'المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية',
    'الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة',
    'التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];

  // يحوّل الأرقام العربية أو اللاتينية إلى عدد صحيح (يرجع NaN لو مش رقم)
  function toInt(v) {
    if (typeof v === 'number') return Number.isInteger(v) ? v : NaN;
    var s = String(v === null || v === undefined ? '' : v)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[\u066C\u060C\s,]/g, '')
      .replace(/\u066B/g, '.');
    if (!/^[0-9]+$/.test(s)) return NaN;
    return parseInt(s, 10);
  }

  var INTERVALS = [1, 3, 7, 14, 30, 60];
  var BOX_MAX = INTERVALS.length - 1;

  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // ٥ -> "٥ أيام"، ٢ -> "يومين"، ١ -> "يوم"
  function daysPhrase(n) {
    n = Math.abs(Math.trunc(Number(n) || 0));
    if (n === 0) return 'لا أيام';
    if (n === 1) return 'يوم';
    if (n === 2) return 'يومين';
    if (n >= 3 && n <= 10) return n + ' أيام';
    return n + ' يومًا';
  }

  function formatDate(iso) {
    var d = parseISO(iso);
    if (!d) return '';
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  function isoOf(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return d;
  }

  function dayDiff(a, b) {
    var A = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    var B = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((A - B) / 86400000);
  }

  function todayISO() { return isoOf(new Date()); }

  var seq = 0;
  function uid() {
    seq += 1;
    return 'h' + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }

  function newState() { return { v: 1, entries: [], days: {} }; }

  function validateEntry(surah, from, to) {
    if (!Number.isInteger(surah) || surah < 1 || surah > 114) return 'رقم السورة غير صحيح.';
    var max = AYAHS[surah - 1];
    if (!Number.isInteger(from) || from < 1 || from > max) return 'آية البداية غير صحيحة (السورة فيها ' + max + ' آية).';
    if (!Number.isInteger(to) || to < from || to > max) return 'آية النهاية غير صحيحة.';
    return null;
  }

  function addEntry(state, o) {
    o = o || {};
    var err = validateEntry(o.surah, o.from, o.to);
    if (err) return { ok: false, error: err };
    for (var i = 0; i < state.entries.length; i++) {
      var e = state.entries[i];
      if (e.surah === o.surah && e.from === o.from && e.to === o.to) {
        return { ok: false, error: 'النطاق ده متسجل بالفعل.' };
      }
    }
    var date = o.date ? (parseISO(o.date) ? o.date : null) : todayISO();
    if (!date) return { ok: false, error: 'التاريخ غير صحيح.' };
    var entry = { id: uid(), surah: o.surah, from: o.from, to: o.to, added: date, last: null, box: 0 };
    state.entries.push(entry);
    return { ok: true, entry: entry };
  }

  function findEntry(state, id) {
    for (var i = 0; i < state.entries.length; i++) if (state.entries[i].id === id) return state.entries[i];
    return null;
  }

  function removeEntry(state, id) {
    for (var i = 0; i < state.entries.length; i++) {
      if (state.entries[i].id === id) { state.entries.splice(i, 1); return true; }
    }
    return false;
  }

  // easy: +2 صناديق، ok: +1، hard: يرجع للصندوق الأول
  function grade(state, id, mark, date) {
    var e = findEntry(state, id);
    if (!e) return { ok: false, error: 'العنصر غير موجود.' };
    if (mark !== 'easy' && mark !== 'ok' && mark !== 'hard') return { ok: false, error: 'التقييم غير صحيح.' };
    var d = date ? (parseISO(date) ? date : null) : todayISO();
    if (!d) return { ok: false, error: 'التاريخ غير صحيح.' };
    if (mark === 'easy') e.box = Math.min(BOX_MAX, e.box + 2);
    else if (mark === 'ok') e.box = Math.min(BOX_MAX, e.box + 1);
    else e.box = 0;
    e.last = d;
    state.days[d] = (state.days[d] || 0) + 1;
    return { ok: true, entry: e, next: nextDueISO(e) };
  }

  function nextDueISO(e) {
    if (!e.last) return e.added; // الجديد مستحق من يوم ما اتسجل
    var base = parseISO(e.last);
    if (!base) return null;
    var days = INTERVALS[e.box] || INTERVALS[BOX_MAX];
    var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
    return isoOf(d);
  }

  function isDue(e, today) {
    var t = parseISO(today) || new Date();
    if (!e.last) {
      var added = parseISO(e.added);
      return !added || dayDiff(t, added) >= 0;
    }
    var last = parseISO(e.last);
    if (!last) return true;
    return dayDiff(t, last) >= (INTERVALS[e.box] || 1);
  }

  function dueList(state, today) {
    var t = today || todayISO();
    var out = state.entries.filter(function (e) { return isDue(e, t); });
    out.sort(function (a, b) {
      var la = a.last ? parseISO(a.last) : parseISO(a.added);
      var lb = b.last ? parseISO(b.last) : parseISO(b.added);
      return (la ? la.getTime() : 0) - (lb ? lb.getTime() : 0);
    });
    return out;
  }

  // عدد الآيات المغطاة (اتحاد النطاقات، بدون تكرار)
  function coveredAyahs(state) {
    var per = {};
    state.entries.forEach(function (e) {
      if (!per[e.surah]) per[e.surah] = [];
      per[e.surah].push([e.from, e.to]);
    });
    var total = 0;
    Object.keys(per).forEach(function (k) {
      var ranges = per[k].sort(function (a, b) { return a[0] - b[0]; });
      var curStart = ranges[0][0], curEnd = ranges[0][1];
      for (var i = 1; i < ranges.length; i++) {
        if (ranges[i][0] <= curEnd + 1) { if (ranges[i][1] > curEnd) curEnd = ranges[i][1]; }
        else { total += curEnd - curStart + 1; curStart = ranges[i][0]; curEnd = ranges[i][1]; }
      }
      total += curEnd - curStart + 1;
    });
    return total;
  }

  function surahsStarted(state) {
    var s = {};
    state.entries.forEach(function (e) { s[e.surah] = true; });
    return Object.keys(s).length;
  }

  function streak(state, today) {
    var t = parseISO(today || todayISO());
    if (!t) return 0;
    var n = 0;
    var probe = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    if (!state.days[isoOf(probe)]) probe = new Date(probe.getFullYear(), probe.getMonth(), probe.getDate() - 1);
    while (state.days[isoOf(probe)]) {
      n += 1;
      probe = new Date(probe.getFullYear(), probe.getMonth(), probe.getDate() - 1);
      if (n > 3650) break;
    }
    return n;
  }

  function stats(state, today) {
    var t = today || todayISO();
    var ayahs = coveredAyahs(state);
    return {
      ayahs: ayahs,
      totalAyahs: 6236,
      percent: Math.round((ayahs / 6236) * 1000) / 10,
      surahs: surahsStarted(state),
      entries: state.entries.length,
      due: dueList(state, t).length,
      reviewsToday: state.days[t] || 0,
      streak: streak(state, t)
    };
  }

  function exportJSON(state) {
    return JSON.stringify({ v: 1, exported: todayISO(), entries: state.entries, days: state.days });
  }

  function importJSON(text) {
    var raw;
    try { raw = JSON.parse(text); } catch (e) { return { ok: false, error: 'الملف مش JSON صالح.' }; }
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entries)) return { ok: false, error: 'الملف مش نسخة احتياطية من حافظ.' };
    var st = newState();
    for (var i = 0; i < raw.entries.length; i++) {
      var e = raw.entries[i] || {};
      if (validateEntry(e.surah, e.from, e.to)) continue;
      var added = parseISO(e.added) ? e.added : todayISO();
      var last = parseISO(e.last) ? e.last : null;
      var box = Number.isInteger(e.box) ? Math.max(0, Math.min(BOX_MAX, e.box)) : 0;
      var dup = st.entries.some(function (x) { return x.surah === e.surah && x.from === e.from && x.to === e.to; });
      if (dup) continue;
      st.entries.push({ id: uid(), surah: e.surah, from: e.from, to: e.to, added: added, last: last, box: box });
    }
    if (raw.days && typeof raw.days === 'object') {
      Object.keys(raw.days).forEach(function (k) {
        var v = raw.days[k];
        if (parseISO(k) && Number.isInteger(v) && v >= 0 && v < 10000) st.days[k] = v;
      });
    }
    if (!st.entries.length) return { ok: false, error: 'مفيش نطاقات صالحة في الملف.' };
    return { ok: true, state: st, imported: st.entries.length };
  }

  return {
    AYAHS: AYAHS, SURAH_NAMES: SURAH_NAMES, INTERVALS: INTERVALS,
    MONTHS: MONTHS, daysPhrase: daysPhrase, formatDate: formatDate,
    toInt: toInt, isoOf: isoOf, parseISO: parseISO, dayDiff: dayDiff, todayISO: todayISO,
    newState: newState, validateEntry: validateEntry, addEntry: addEntry, removeEntry: removeEntry,
    findEntry: findEntry, grade: grade, isDue: isDue, dueList: dueList, nextDueISO: nextDueISO,
    coveredAyahs: coveredAyahs, surahsStarted: surahsStarted, streak: streak, stats: stats,
    exportJSON: exportJSON, importJSON: importJSON
  };
}));
