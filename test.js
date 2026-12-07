/* اختبارات حافظ — node test.js */
var C = require('./core.js');
var pass = 0, fail = 0, fails = [];
function ok(cond, msg) { if (cond) pass++; else { fail++; fails.push(msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' (got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b) + ')'); }

// البيانات الأساسية
eq(C.AYAHS.length, 114, 'عدد السور ١١٤');
eq(C.AYAHS.reduce(function (a, b) { return a + b; }, 0), 6236, 'مجموع الآيات ٦٢٣٦');
eq(C.SURAH_NAMES.length, 114, 'أسماء السور ١١٤');
eq(C.AYAHS[0], 7, 'الفاتحة ٧ آيات');
eq(C.AYAHS[1], 286, 'البقرة ٢٨٦');
eq(C.AYAHS[113], 6, 'الناس ٦');
eq(C.SURAH_NAMES[1], 'البقرة', 'اسم السورة الثانية');
eq(C.SURAH_NAMES[35], 'يس', 'اسم يس');

// التواريخ
eq(C.isoOf(new Date(2026, 11, 7)), '2026-12-07', 'isoOf');
eq(C.isoOf(new Date(2026, 0, 5)), '2026-01-05', 'isoOf بادئة صفر');
ok(C.parseISO('2026-12-07') instanceof Date, 'parseISO صالح');
eq(C.parseISO('2026-02-30'), null, 'parseISO يوم غير موجود');
eq(C.parseISO('2026-13-01'), null, 'parseISO شهر ١٣');
eq(C.parseISO('abc'), null, 'parseISO نص');
eq(C.parseISO(''), null, 'parseISO فاضي');
eq(C.parseISO(null), null, 'parseISO null');
eq(C.dayDiff(new Date(2026, 11, 10), new Date(2026, 11, 7)), 3, 'فرق ٣ أيام');
eq(C.dayDiff(new Date(2026, 11, 7), new Date(2026, 11, 10)), -3, 'فرق سالب');
eq(C.dayDiff(new Date(2026, 0, 1), new Date(2025, 11, 31)), 1, 'فرق عبر السنة');

// التحقق
ok(C.validateEntry(1, 1, 7) === null, 'نطاق صالح');
ok(C.validateEntry(0, 1, 1) !== null, 'سورة ٠ مرفوضة');
ok(C.validateEntry(115, 1, 1) !== null, 'سورة ١١٥ مرفوضة');
ok(C.validateEntry(1, 0, 3) !== null, 'بداية ٠ مرفوضة');
ok(C.validateEntry(1, 1, 8) !== null, 'نهاية أكبر من آيات السورة');
ok(C.validateEntry(2, 5, 3) !== null, 'نهاية قبل البداية');
ok(C.validateEntry(1.5, 1, 2) !== null, 'سورة كسر مرفوضة');
ok(C.validateEntry(2, 286, 286) === null, 'آخر آية في البقرة');

// الإضافة
var s = C.newState();
var r = C.addEntry(s, { surah: 2, from: 1, to: 5, date: '2026-12-01' });
ok(r.ok, 'إضافة ناجحة');
eq(s.entries.length, 1, 'عنصر واحد');
eq(r.entry.box, 0, 'الصندوق الأول');
eq(r.entry.last, null, 'لسه ما راجعش');
eq(C.addEntry(s, { surah: 2, from: 1, to: 5 }).ok, false, 'تكرار مرفوض');
eq(C.addEntry(s, { surah: 2, from: 0, to: 5 }).ok, false, 'إضافة غير صالحة مرفوضة');
eq(C.addEntry(s, { surah: 2, from: 6, to: 9, date: '2026-99-99' }).ok, false, 'تاريخ غلط مرفوض');
eq(C.addEntry(s, { surah: 3, from: 1, to: 2 }).entry.added, C.todayISO(), 'التاريخ الافتراضي اليوم');
eq(s.entries.length, 2, 'عنصرين');
eq(C.removeEntry(s, s.entries[0].id), true, 'حذف');
eq(s.entries.length, 1, 'بعد الحذف');
eq(C.removeEntry(s, 'nope'), false, 'حذف معرّف غير موجود');

// التقييم
var s2 = C.newState();
var e1 = C.addEntry(s2, { surah: 36, from: 1, to: 10, date: '2026-12-01' }).entry;
var g1 = C.grade(s2, e1.id, 'ok', '2026-12-02');
ok(g1.ok, 'تقييم ناجح');
eq(e1.box, 1, 'ok يرفع صندوقًا');
eq(e1.last, '2026-12-02', 'تاريخ آخر مراجعة');
eq(g1.next, '2026-12-05', 'الاستحقاق بعد ٣ أيام');
eq(C.grade(s2, e1.id, 'easy', '2026-12-05').ok, true, 'easy');
eq(e1.box, 3, 'easy يرفع صندوقين');
eq(e1.last, '2026-12-05', 'تاريخ easy');
eq(C.grade(s2, e1.id, 'hard', '2026-12-06').ok, true, 'hard');
eq(e1.box, 0, 'hard يرجع للصندوق الأول');
eq(C.grade(s2, e1.id, 'weird').ok, false, 'تقييم غير معروف مرفوض');
eq(C.grade(s2, 'nope', 'ok').ok, false, 'معرّف غير موجود مرفوض');
for (var i = 0; i < 12; i++) C.grade(s2, e1.id, 'easy', '2026-12-06');
eq(e1.box, 5, 'الصندوق بيتوقف عند الأخير');
eq(s2.days['2026-12-06'], 13, 'عدّاد المراجعات اليومي');
eq(C.stats(s2, '2026-12-06').reviewsToday, 13, 'stats اليوم');

// الاستحقاق
var s3 = C.newState();
var a = C.addEntry(s3, { surah: 1, from: 1, to: 7, date: '2026-12-07' }).entry;
var b = C.addEntry(s3, { surah: 112, from: 1, to: 4, date: '2026-12-07' }).entry;
eq(C.isDue(a, '2026-12-07'), true, 'الجديد مستحق');
C.grade(s3, a.id, 'ok', '2026-12-07');
eq(C.isDue(a, '2026-12-07'), false, 'بعد المراجعة مش مستحق');
eq(C.isDue(a, '2026-12-09'), false, 'قبل ٣ أيام مش مستحق');
eq(C.isDue(a, '2026-12-10'), true, 'بعد ٣ أيام مستحق');
eq(C.dueList(s3, '2026-12-07').length, 1, 'عنصر واحد مستحق');
eq(C.dueList(s3, '2026-12-07')[0].id, b.id, 'الأقدم أولًا');
eq(C.dueList(s3, '2026-12-10').length, 2, 'الاتنين مستحقين');
eq(C.nextDueISO(b), '2026-12-07', 'الجديد مستحق من يوم تسجيله');

// التغطية
var s4 = C.newState();
C.addEntry(s4, { surah: 1, from: 1, to: 3, date: '2026-12-01' });
C.addEntry(s4, { surah: 1, from: 4, to: 6, date: '2026-12-01' });
eq(C.coveredAyahs(s4), 6, 'نطاقات متجاورة تتجمع');
C.addEntry(s4, { surah: 1, from: 5, to: 7, date: '2026-12-01' });
eq(C.coveredAyahs(s4), 7, 'النطاق المتداخل مش بيتحسب مرتين');
C.addEntry(s4, { surah: 2, from: 1, to: 5, date: '2026-12-01' });
eq(C.coveredAyahs(s4), 12, 'سورتين');
eq(C.surahsStarted(s4), 2, 'عدد السور المبدوءة');
eq(C.coveredAyahs(C.newState()), 0, 'حالة فاضية');
var st4 = C.stats(s4, '2026-12-01');
eq(st4.ayahs, 12, 'stats الآيات');
eq(st4.percent, 0.2, 'stats النسبة');
eq(st4.due, 4, 'stats المستحق');

// السلسلة
var s5 = C.newState();
var x = C.addEntry(s5, { surah: 1, from: 1, to: 7, date: '2026-12-01' }).entry;
C.grade(s5, x.id, 'ok', '2026-12-04');
C.grade(s5, x.id, 'ok', '2026-12-05');
C.grade(s5, x.id, 'ok', '2026-12-06');
eq(C.streak(s5, '2026-12-06'), 3, 'سلسلة ٣ أيام');
eq(C.streak(s5, '2026-12-07'), 3, 'السلسلة بتكمل لو النهاردة لسه');
eq(C.streak(C.newState(), '2026-12-07'), 0, 'سلسلة صفر');
C.grade(s5, x.id, 'ok', '2026-12-08');
eq(C.streak(s5, '2026-12-08'), 1, 'يوم ٧ ناقص فتوقفت السلسلة');
C.grade(s5, x.id, 'ok', '2026-12-07');
eq(C.streak(s5, '2026-12-08'), 5, 'سلسلة ٥ أيام متصلة');

// الصيغ العربية
eq(C.daysPhrase(1), 'يوم', 'صيغة يوم');
eq(C.daysPhrase(2), 'يومين', 'صيغة يومين');
eq(C.daysPhrase(3), '3 أيام', 'صيغة ٣ أيام');
eq(C.daysPhrase(10), '10 أيام', 'صيغة ١٠ أيام');
eq(C.daysPhrase(30), '30 يومًا', 'صيغة ٣٠ يومًا');
eq(C.daysPhrase(60), '60 يومًا', 'صيغة ٦٠ يومًا');
eq(C.formatDate('2026-12-07'), '7 ديسمبر 2026', 'تنسيق التاريخ');
eq(C.formatDate('2026-02-18'), '18 فبراير 2026', 'تنسيق فبراير');
eq(C.formatDate('bad'), '', 'تاريخ غلط يرجع فاضي');
eq(C.MONTHS.length, 12, '١٢ شهر');

// النسخ الاحتياطي
var s6 = C.newState();
var y = C.addEntry(s6, { surah: 18, from: 1, to: 10, date: '2026-12-02' }).entry;
C.grade(s6, y.id, 'ok', '2026-12-03');
var txt = C.exportJSON(s6);
var back = C.importJSON(txt);
ok(back.ok, 'استيراد نسخة سليمة');
eq(back.state.entries.length, 1, 'عنصر بعد الاستيراد');
eq(back.state.entries[0].box, 1, 'الصندوق محفوظ');
eq(back.state.days['2026-12-03'], 1, 'عدّاد الأيام محفوظ');
eq(C.importJSON('not json').ok, false, 'JSON غلط مرفوض');
eq(C.importJSON('{"a":1}').ok, false, 'ملف غريب مرفوض');
eq(C.importJSON(JSON.stringify({ entries: [{ surah: 999, from: 1, to: 2 }] })).ok, false, 'كل النطاقات غلط مرفوضة');
var mixed = C.importJSON(JSON.stringify({ entries: [
  { surah: 1, from: 1, to: 7, added: '2026-12-01', last: null, box: 99 },
  { surah: 1, from: 1, to: 7, added: '2026-12-01' },
  { surah: 0, from: 1, to: 2 }
], days: { '2026-12-01': 2, 'bad': 5 } }));
ok(mixed.ok, 'استيراد مختلط ينجح بالصالح');
eq(mixed.state.entries.length, 1, 'المكرر والغلط اترفضوا');
eq(mixed.state.entries[0].box, 5, 'الصندوق اتظبط على الأخير');
eq(Object.keys(mixed.state.days).length, 1, 'الأيام الغلط اترفضت');

eq(C.toInt('٥'), 5, 'الأرقام العربية بتتحول');
eq(C.toInt('1٥'), 15, 'المختلط بيتحول');
eq(C.toInt(7), 7, 'الرقم الصحيح زي ما هو');
ok(isNaN(C.toInt('')), 'الفاضي NaN');

console.log(pass + ' passed, ' + fail + ' failed');
if (fail) { console.log(fails.join('\n')); process.exit(1); }
