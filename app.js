/* حافظ — الواجهة — Hafiz contributors */
(function () {
  'use strict';
  var C = window.HafizCore;
  var KEY = 'hafiz.v1';
  var state = load();
  var view = 'home';
  var flash = '';
  var reviewQueue = [];

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return C.newState();
      var r = C.importJSON(raw);
      return r.ok ? r.state : C.newState();
    } catch (e) { return C.newState(); }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, entries: state.entries, days: state.days }));
    } catch (e) {}
  }

  var AR_D = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  // يحوّل أي أرقام لاتينية يكتبها المستخدم إلى أرقام عربية أثناء الكتابة
  function arabizeDigits(el) {
    el.addEventListener('input', function () {
      var v = el.value.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
      if (v !== el.value) el.value = v;
    });
    return el;
  }

  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR_D[+d]; });
  }
  // أرقام كبيرة (عدد الآيات) بفاصل آلاف
  function arG(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/[0-9]/g, function (d) { return AR_D[+d]; });
  }

  function pct(p) {
    var s = (p < 10 && p % 1 !== 0) ? p.toFixed(1) : String(Math.round(p));
    return ar(s).replace('.', '٫') + '٪';
  }

  function h(tag, props, kids) {
    var el = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === 'text') el.textContent = props[k];
      else if (k === 'class') el.className = props[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), props[k]);
      else if (props[k] !== null && props[k] !== undefined) el.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }

  function surahLabel(n) { return C.SURAH_NAMES[n - 1] + ' (' + ar(n) + ')'; }
  function rangeLabel(e) {
    if (e.from === 1 && e.to === C.AYAHS[e.surah - 1]) return 'السورة كاملة';
    if (e.from === e.to) return 'الآية ' + ar(e.from);
    return 'الآيات ' + ar(e.from) + '–' + ar(e.to);
  }

  function statCard(label, value, note) {
    return h('div', { class: 'card stat' }, [
      h('div', { class: 'stat-l', text: label }),
      h('div', { class: 'stat-v', text: value }),
      note ? h('div', { class: 'muted small', text: note }) : null
    ]);
  }

  function go(v) { view = v; flash = ''; if (v === 'review') reviewQueue = C.dueList(state).slice(); render(); }

  function render() {
    var app = document.getElementById('app');
    app.textContent = '';
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-go') === view);
    if (flash) app.appendChild(h('div', { class: 'flash', id: 'flash', text: flash }));
    if (view === 'home') app.appendChild(viewHome());
    else if (view === 'add') app.appendChild(viewAdd());
    else if (view === 'review') app.appendChild(viewReview());
    else app.appendChild(viewBackup());
  }

  function viewHome() {
    var st = C.stats(state);
    var wrap = h('section', {}, []);
    wrap.appendChild(h('div', { class: 'grid' }, [
      statCard('نسبة الإتمام', pct(st.percent), arG(st.ayahs) + ' من ' + arG(st.totalAyahs) + ' آية'),
      statCard('مستحق اليوم', ar(st.due), st.due ? 'ابدأ المراجعة' : 'مفيش مراجعة متأخرة'),
      statCard('سلسلة الأيام', ar(st.streak), st.streak ? 'يوم متصل' : 'لسه ما بدأتش'),
      statCard('السور', ar(st.surahs), ar(st.entries) + ' نطاق مسجل')
    ]));
    var bar = h('div', { class: 'progress' }, [h('span', { style: 'width:' + Math.min(100, st.percent) + '%' })]);
    wrap.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'row between' }, [
        h('b', { text: 'التقدم في الحفظ' }),
        h('span', { class: 'muted small num', text: pct(st.percent) })
      ]),
      bar,
      h('div', { class: 'row gap' }, [
        h('button', { class: 'primary', type: 'button', id: 'btnStart', text: st.due ? 'راجع المستحق (' + ar(st.due) + ')' : 'مراجعة اليوم', onclick: function () { go('review'); } }),
        h('button', { class: 'ghost', type: 'button', id: 'btnAdd', text: 'أضف حفظ جديد', onclick: function () { go('add'); } })
      ])
    ]));
    wrap.appendChild(h('h2', { class: 'h2', text: 'المحفوظ' }));
    if (!state.entries.length) {
      wrap.appendChild(h('div', { class: 'empty', text: 'لسه ما سجلتش حاجة. اضغط «أضف حفظ جديد» واختار السورة والآيات.' }));
    } else {
      var bySurah = {};
      state.entries.forEach(function (e) { (bySurah[e.surah] = bySurah[e.surah] || []).push(e); });
      var list = h('div', { class: 'list' }, []);
      Object.keys(bySurah).map(Number).sort(function (a, b) { return a - b; }).forEach(function (s) {
        bySurah[s].sort(function (a, b) { return a.from - b.from; }).forEach(function (e) {
          var due = C.isDue(e);
          list.appendChild(h('div', { class: 'item' }, [
            h('div', { class: 'grow' }, [
              h('div', { class: 'item-t', text: surahLabel(e.surah) }),
              h('div', { class: 'muted small', text: rangeLabel(e) + ' — ' + (e.last ? 'آخر مراجعة ' + ar(C.formatDate(e.last)) : 'لسه ما اتراجعش') }),
              h('div', { class: 'small ' + (due ? 'due' : 'ok'), text: due ? 'مستحق للمراجعة' : 'المراجعة القادمة ' + ar(C.formatDate(C.nextDueISO(e))) })
            ]),
            h('button', { class: 'ghost small', type: 'button', text: 'حذف', onclick: function () {
              if (!window.confirm('تحذف «' + surahLabel(e.surah) + ' — ' + rangeLabel(e) + '»؟')) return;
              C.removeEntry(state, e.id); save(); flash = 'تم الحذف.'; render();
            } })
          ]));
        });
      });
      wrap.appendChild(list);
    }
    return wrap;
  }

  function viewAdd() {
    var wrap = h('section', {}, []);
    wrap.appendChild(h('h2', { class: 'h2', text: 'حفظ جديد' }));
    var sel = h('select', { id: 'fSurah', class: 'input' }, C.SURAH_NAMES.map(function (n, i) {
      return h('option', { value: String(i + 1), text: ar(i + 1) + ' — ' + n });
    }));
    var from = arabizeDigits(h('input', { id: 'fFrom', class: 'input', type: 'text', inputmode: 'numeric', maxlength: '3', value: ar(1) }));
    var to = arabizeDigits(h('input', { id: 'fTo', class: 'input', type: 'text', inputmode: 'numeric', maxlength: '3', value: ar(1) }));
    var hint = h('div', { class: 'muted small', id: 'fHint', text: '' });
    function syncHint() {
      var n = +sel.value;
      var max = C.AYAHS[n - 1];
      hint.textContent = 'سورة ' + C.SURAH_NAMES[n - 1] + ' فيها ' + ar(max) + ' آية.';
    }
    sel.addEventListener('change', function () {
      var max = C.AYAHS[+sel.value - 1];
      to.value = ar(max);
      var fv = C.toInt(from.value);
      if (!(fv >= 1 && fv <= max)) from.value = ar(1);
      syncHint();
    });
    syncHint();
    to.value = ar(C.AYAHS[0]);
    var err = h('p', { class: 'err', id: 'formErr', text: '' });
    var form = h('form', { class: 'card', id: 'addForm', onsubmit: function (ev) {
      ev.preventDefault();
      var r = C.addEntry(state, { surah: +sel.value, from: C.toInt(from.value), to: C.toInt(to.value) });
      if (!r.ok) { err.textContent = r.error; return; }
      save();
      flash = 'تم تسجيل ' + surahLabel(r.entry.surah) + ' — ' + rangeLabel(r.entry) + '.';
      reviewQueue = [];
      view = 'home';
      render();
    } }, [
      h('label', { class: 'lbl', for: 'fSurah', text: 'السورة' }),
      sel,
      h('div', { class: 'two' }, [
        h('div', {}, [h('label', { class: 'lbl', for: 'fFrom', text: 'من آية' }), from]),
        h('div', {}, [h('label', { class: 'lbl', for: 'fTo', text: 'إلى آية' }), to])
      ]),
      hint,
      h('div', { class: 'row gap' }, [
        h('button', { class: 'primary', type: 'submit', id: 'btnSave', text: 'سجّل الحفظ' }),
        h('button', { class: 'ghost', type: 'button', text: 'رجوع', onclick: function () { go('home'); } })
      ]),
      err
    ]);
    wrap.appendChild(form);
    wrap.appendChild(h('p', { class: 'muted small', text: 'التسجيل بيبدأ المراجعة من أول صندوق: مراجعة بعد يوم، وبعدها ٣ أيام، ٧، ١٤، ٣٠، ثم كل ٦٠ يوم.' }));
    return wrap;
  }

  function viewReview() {
    var wrap = h('section', {}, []);
    wrap.appendChild(h('h2', { class: 'h2', text: 'مراجعة اليوم' }));
    if (!reviewQueue.length) {
      var st = C.stats(state);
      wrap.appendChild(h('div', { class: 'empty', text: st.due ? 'خلصت كل المستحق. بارك الله فيك.' : 'مفيش حاجة مستحقة النهاردة. ارجع بكره.' }));
      wrap.appendChild(h('div', { class: 'row gap' }, [
        h('button', { class: 'primary', type: 'button', text: 'الرئيسية', onclick: function () { go('home'); } })
      ]));
      return wrap;
    }
    var e = C.findEntry(state, reviewQueue[0].id);
    if (!e) { reviewQueue.shift(); return viewReview(); }
    var left = reviewQueue.length;
    wrap.appendChild(h('div', { class: 'card review', id: 'revCard' }, [
      h('div', { class: 'muted small', text: 'باقي ' + ar(left) + ' في قائمة النهاردة' }),
      h('div', { class: 'rev-surah', id: 'revSurah', text: surahLabel(e.surah) }),
      h('div', { class: 'rev-range', id: 'revRange', text: rangeLabel(e) }),
      h('div', { class: 'muted small', text: e.last ? 'آخر مراجعة: ' + ar(C.formatDate(e.last)) + ' — الصندوق ' + ar(e.box + 1) + ' من ' + ar(C.INTERVALS.length) : 'أول مراجعة' }),
      h('div', { class: 'grades' }, [
        h('button', { class: 'grade hard', type: 'button', id: 'gHard', text: 'صعب — أعده بكره', onclick: function () { doGrade(e.id, 'hard'); } }),
        h('button', { class: 'grade mid', type: 'button', id: 'gOk', text: 'متوسط — بعد ' + ar(C.daysPhrase(C.INTERVALS[Math.min(C.INTERVALS.length - 1, e.box + 1)])), onclick: function () { doGrade(e.id, 'ok'); } }),
        h('button', { class: 'grade easy', type: 'button', id: 'gEasy', text: 'سهل — بعد ' + ar(C.daysPhrase(C.INTERVALS[Math.min(C.INTERVALS.length - 1, e.box + 2)])), onclick: function () { doGrade(e.id, 'easy'); } })
      ])
    ]));
    return wrap;
  }

  function doGrade(id, mark) {
    var r = C.grade(state, id, mark);
    if (!r.ok) { flash = r.error; render(); return; }
    save();
    reviewQueue = reviewQueue.filter(function (x) { return x.id !== id; });
    flash = 'تم. المراجعة القادمة ' + ar(C.formatDate(r.next)) + '.';
    render();
  }

  function viewBackup() {
    var wrap = h('section', {}, []);
    wrap.appendChild(h('h2', { class: 'h2', text: 'نسخة احتياطية' }));
    var txt = h('textarea', { class: 'input mono', id: 'bkText', rows: '6', readonly: 'readonly', text: C.exportJSON(state) });
    var msg = h('p', { class: 'muted small', id: 'bkMsg', text: '' });
    var file = h('input', { type: 'file', id: 'bkFile', accept: '.json,application/json', class: 'input' });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var r = C.importJSON(String(rd.result));
        if (!r.ok) { msg.textContent = r.error; msg.className = 'err'; return; }
        state = r.state; save();
        flash = 'تم استرجاع ' + ar(r.imported) + ' نطاق.';
        view = 'home'; render();
      };
      rd.readAsText(f);
    });
    wrap.appendChild(h('div', { class: 'card' }, [
      h('p', { class: 'small', text: 'احفظ ملفًا بكل المحفوظ والمراجعات، أو استرجعه على جهاز آخر.' }),
      txt,
      h('div', { class: 'row gap' }, [
        h('button', { class: 'primary', type: 'button', id: 'btnCopy', text: 'انسخ النص', onclick: function () {
          var done = function (ok) { msg.textContent = ok ? 'تم النسخ.' : 'تعذّر النسخ.'; msg.className = 'muted small'; };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt.value).then(function () { done(true); }, function () { done(false); });
          else { txt.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} done(ok); }
        } }),
        h('button', { class: 'ghost', type: 'button', id: 'btnDl', text: 'نزّل ملف', onclick: function () {
          var blob = new Blob([txt.value], { type: 'application/json' });
          var a = h('a', { href: URL.createObjectURL(blob), download: 'hafiz-backup.json' });
          document.body.appendChild(a); a.click(); a.remove();
        } }),
        h('button', { class: 'danger', type: 'button', id: 'btnWipe', text: 'امسح كل البيانات', onclick: function () {
          if (!window.confirm('هيتحذف كل المحفوظ نهائيًا من الجهاز. متأكد؟')) return;
          state = C.newState(); save(); flash = 'تم مسح البيانات.'; view = 'home'; render();
        } })
      ]),
      h('label', { class: 'lbl', for: 'bkFile', text: 'استرجاع من ملف' }),
      file,
      msg
    ]));
    return wrap;
  }

  document.getElementById('tabs').addEventListener('click', function (ev) {
    var b = ev.target.closest('.tab');
    if (b) go(b.getAttribute('data-go'));
  });

  window.__hafiz = {
    state: function () { return state; },
    go: go,
    stats: function () { return C.stats(state); },
    add: function (o) { var r = C.addEntry(state, o); if (r.ok) save(); return r; },
    grade: function (id, m) { var r = C.grade(state, id, m); if (r.ok) save(); return r; }
  };

  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
