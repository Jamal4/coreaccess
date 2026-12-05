        // ---- D10 (4 Dec, harness only): D10-1 quote sector (default Construction, list spelling, no revision), D10-2 list from Settings › QuoteSectors, D10-3 contract + track record
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['d10s@t.com', 'd10d@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tS = add(em[0], { SC: 2, PS: 1 }), tD = add(em[1], oDir_());
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var Q = function (no) { var r = db.rows('Quotes').filter(function (x) { return String(x.QuoteNo) === no; }); return Object.assign({}, r[r.length - 1]); };
          var base = function (o) { return Object.assign({ type: 'Sale', cust: 'CUST-0001', site: 'SITE-0001', attention: '', subject: 'D10 sector', date: '2026-12-04', valid: '2027-01-03', prep: '', adv: 30, vat: 'none', cash: true,
            lines: [{ code: '', desc: 'Frame set', qty: 2, unit: 'pc', rate: 5000 }] }, o || {}); };
          var setK = function (k, v) { var r = find(db.rows('Settings'), 'Key', k); if (r) db.update('Settings', r, { Value: v }); else db.insert('Settings', { Key: k, Value: v }); };
          // D10-1 quote
          rc(); var F0 = officeQuoteForm(tS, ''), s0 = officeQuoteSave(tS, base({ subject: 'D10 none sent' })), s1 = officeQuoteSave(tS, base({ subject: 'D10 power', sector: ' power ' })), F1 = officeQuoteForm(tS, s1.no).quote;
          db.update('Quotes', must(db, 'Quotes', 'QuoteNo', s1.no), { Status: 'Sent' }); var F1b = officeQuoteForm(tS, s1.no).quote;
          rc(); var s2 = officeQuoteSave(tS, base({ no: s1.no, ev: F1b.ev, subject: 'D10 power', sector: 'Industrial' })), q2 = Q(s1.no);
          rc(); var st2 = E(function () { officeQuoteSave(tS, base({ no: s1.no, ev: F1b.ev, subject: 'D10 power', sector: 'Power' })); });
          rc(); var bad = E(function () { officeQuoteSave(tS, base({ subject: 'x', sector: 'Mining' })); }), bad2 = E(function () { officeQuoteSave(tS, base({ subject: 'x', sector: 5 })); });
          var F2 = officeQuoteForm(tS, s1.no).quote; rc(); var s3 = officeQuoteSave(tS, base({ no: s1.no, ev: F2.ev, subject: 'D10 power', sector: '' }));
          var qn0 = Object.assign({}, Q(s0.no)); delete qn0.Sector; var qn1 = Object.assign({}, qn0, { Sector: '' });
          EQ('D10-1 quote: 7 sectors offered, default Construction; new quote without one = Construction; typed spelling -> the list one; a change alone on a Sent quote = no revision, new ev (old = STALE); not listed / not text refused; blank clears; no sector = ev as before',
            [F0.sectors.join('/'), F0.secDef, Q(s0.no).Sector, F1.sector, s2.changed, q2.Rev, q2.Status, q2.Sector, s2.ev !== F1b.ev, st2, bad, bad2, Q(s1.no).Sector === '' && s3.ev !== F2.ev, oQeEv_(db, qn0) === oQeEv_(db, qn1)].join('|'),
            'Construction/Industrial/Petrochemical/Power/Commercial/Infrastructure/Other|Construction|Construction|Power|false|0|Sent|Industrial|true|STALE|BADINPUT|sector|BADINPUT|sector|true|true');
          // D10-2 list from Settings
          var k0 = find(db.rows('Settings'), 'Key', 'QuoteSectors'), v0 = k0 ? k0.Value : null;
          var g0 = officeSetGet(tD), fl = g0.f.filter(function (x) { return x.k === 'QuoteSectors'; })[0];
          rc(); var sv = officeSetSave(tD, { ev: g0.ev, v: { QuoteSectors: 'Mining, Power; Marine,  Mining' } }), F3 = officeQuoteForm(tS, '');
          var F4 = officeQuoteForm(tS, s0.no).quote; rc(); var keep = E(function () { officeQuoteSave(tS, base({ no: s0.no, ev: F4.ev, subject: 'D10 none sent', sector: 'Construction' })); }), sw = E(function () { officeQuoteSave(tS, base({ subject: 'D10 marine', sector: 'marine' })); });
          var nm = db.rows('Quotes').filter(function (q) { return q.Subject === 'D10 marine'; })[0], s5 = officeQuoteSave(tS, base({ subject: 'D10 def2' }));
          if (k0) db.update('Settings', find(db.rows('Settings'), 'Key', 'QuoteSectors'), { Value: v0 }); else setK('QuoteSectors', '');
          EQ('D10-2 Settings › Project sectors (company group, text); the form offers that list (deduped, , or ;); default = first when Construction is not in it; an old value no longer listed is kept; blank = standard list again',
            [fl && fl.g, fl && fl.ty, sv.saved.join(','), F3.sectors.join('/'), F3.secDef, keep, sw, nm && nm.Sector, Q(s5.no).Sector, oD10List_(db).length].join('|'), 'co|t|QuoteSectors|Mining/Power/Marine|Mining|ok|ok|Marine|Mining|7');
          // D10-3 contract + track record
          rc(); var s6 = officeQuoteSave(tS, base({ subject: 'D10 job', sector: 'Petrochemical' })), f6 = officeContractList(tS).free.filter(function (x) { return x.no === s6.no; })[0];
          rc(); var mk = officeContractMake(tS, { quote: s6.no, qv: f6.qv, kind: 'WO', no: 'WO-D10', date: '2026-12-04', adv: 0, pm: '' }), G = officeContractGet(tS, mk.job);
          var by = function (j) { return officeTrackList(tD).rows.filter(function (x) { return x.job === j; })[0]; }, a = by(mk.job);
          var o1 = officeTrackSave(tD, { src: 'Own', job: mk.job, sector: 'Power', ev: a.ev }), b = by(mk.job);
          var o2 = officeTrackSave(tD, { src: 'Own', job: mk.job, sector: '', ev: b.ev }), c = by(mk.job);
          db.update('Quotes', must(db, 'Quotes', 'QuoteNo', s6.no), { Sector: '' }); var d = by(mk.job), Gd = officeContractGet(tS, mk.job);
          db.update('Quotes', must(db, 'Quotes', 'QuoteNo', s6.no), { Sector: 'Petrochemical' });
          OTR_OPT_ = { amounts: false, partners: false, day: '2026-12-04', cols: ['client', 'project', 'sector', 'period'] }; var sp = PDF_SPECS.Track(db, ''); OTR_OPT_ = null;
          var gr = sp.blocks.filter(function (x) { return x.t === 'grid'; })[0], ci = gr.cols.map(function (x) { return x.h; }).indexOf('Sector'), inPdf = gr.rows.some(function (r) { return r[ci] === 'Petrochemical'; });
          EQ('D10-3 contract view shows the quote sector; track record own row = the quote sector (auto), typed override wins, blank = auto again; quote without one = default Construction (contract: blank); PDF Sector column carries it',
            [G.sector, a.sector, a.auto.sector, !!o1.id, b.sector, c.sector, d.sector, d.auto.sector, Gd.sector, ci >= 0, inPdf].join('|'), 'Petrochemical|Petrochemical|Petrochemical|true|Power|Petrochemical|Construction|Construction||true|true');
          // D10b (CR fix 3): the sheet gets a text-marked sector ("1/2", "3-4" stay text, not dates); the cached row keeps the plain value; unchanged = no write; cleared = blank cell
          var w3 = [], r3 = { QuoteNo: 'Q-D10B', Sector: 'Construction', _r: 2 }, f3 = Object.create(SheetDb.prototype);
          f3.sheet = function () { return { getRange: function () { return { setValue: function (x) { w3.push(x); } }; } }; }; f3.headers = function () { return ['QuoteNo', 'Sector']; }; f3.rows = function () { return [r3]; };
          var p1 = oD10Put_(f3, 'Q-D10B', '1/2'), c1 = r3.Sector, p2 = oD10Put_(f3, 'Q-D10B', '1/2'), p3 = oD10Put_(f3, 'Q-D10B', '3-4'), p4 = oD10Put_(f3, 'Q-D10B', '');
          EQ('D10b-1 sector write: sheet value text-marked, cache plain, unchanged = no write, cleared = blank', [p1, c1, p2, p3, p4, r3.Sector, w3.join(',')].join('|'), "true|1/2|false|true|true||'1/2,'3-4,");
        } catch (e) { eq('D10 block crashed after ' + LAST, String(e && e.stack || e), ''); } })();
