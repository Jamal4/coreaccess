        // ---- Batch 9 (29 Nov, harness only): B9-1 quote editor scaffold type (no revision), B9-2 contract make / edit, B9-3 challan picker, B9-4 track record (auto / override / partner / PDF picture)
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b9s@t.com', 'b9d@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tS9 = add(em[0], { SC: 2, PS: 1 }), tD9 = add(em[1], oDir_());
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var Q = function (no) { var r = db.rows('Quotes').filter(function (x) { return String(x.QuoteNo) === no; }); return Object.assign({}, r[r.length - 1]); };
          // B9-1 quote editor
          rc(); var F0 = officeQuoteForm(tS9, ''), s1 = officeQuoteSave(tS9, base({ prep: '', subject: 'B9 ringlock', sc: 'Ringlock scaffold' })), F1 = officeQuoteForm(tS9, s1.no).quote;
          db.update('Quotes', must(db, 'Quotes', 'QuoteNo', s1.no), { Status: 'Sent' }); var F1b = officeQuoteForm(tS9, s1.no).quote;
          rc(); var s2 = officeQuoteSave(tS9, base({ prep: '', no: s1.no, ev: F1b.ev, subject: 'B9 ringlock', sc: 'Tubular scaffold' })), q2 = Q(s1.no);
          rc(); var st2 = E(function () { officeQuoteSave(tS9, base({ prep: '', no: s1.no, ev: F1b.ev, subject: 'B9 ringlock', sc: 'Tubular scaffold' })); });
          rc(); var bad = E(function () { officeQuoteSave(tS9, base({ prep: '', subject: 'x', sc: 'Cuplock' })); });
          var ql = officeQuoteList(tS9).rows.filter(function (r) { return r.no === s1.no; })[0], qv = officeQuoteGet(tS9, s1.no);
          var qn0 = Object.assign({}, Q(s1.no)); delete qn0.ScaffType; var qn1 = Object.assign({}, qn0, { ScaffType: '' });
          EQ('B9-1 quote: 4 types offered; saved + shown (form / list / view); a type change alone on a Sent quote = no revision, new ev (old ev = STALE); bad type refused; no type = ev as before',
            [F0.scTypes.join('/'), F1.sc, s2.changed, q2.Rev, q2.Status, q2.ScaffType, s2.ev !== F1b.ev, st2, bad, ql.sc, qv.sc, oQeEv_(db, qn0) === oQeEv_(db, qn1)].join('|'),
            'Ringlock scaffold/Tubular scaffold/Frame scaffold/Aluminium scaffold|Ringlock scaffold|false|0|Sent|Tubular scaffold|true|STALE|BADINPUT|scaffold type|Tubular scaffold|Tubular scaffold|true');
          // B9-2 contract
          rc(); var s3 = officeQuoteSave(tS9, base({ prep: '', subject: 'B9 frame', type: 'Sale', lines: [{ code: '', desc: 'Frame set', qty: 2, unit: 'pc', rate: 5000 }] })), L3 = officeContractList(tS9), f3 = L3.free.filter(function (x) { return x.no === s3.no; })[0];
          rc(); var bad3 = E(function () { officeContractMake(tS9, { quote: s3.no, qv: f3.qv, kind: 'WO', no: 'WO-B9', date: '2026-11-20', adv: 0, pm: '', sc: 'x' }); });
          rc(); var mk = officeContractMake(tS9, { quote: s3.no, qv: f3.qv, kind: 'WO', no: 'WO-B9', date: '2026-11-20', adv: 0, pm: '', sc: 'Frame scaffold' }), G3 = officeContractGet(tS9, mk.job), q3 = Q(s3.no).ScaffType;
          var r3 = officeContractList(tS9).rows.filter(function (x) { return x.job === mk.job; })[0], sv = function (sc, ev) { rc(); return officeContractSave(tS9, { job: mk.job, ev: ev, kind: 'WO', no: 'WO-B9', date: '2026-11-20', pm: '', status: G3.status, notes: '', adv: 0, sdAmount: '', sdCheque: '', sdStatus: 'None', sc: sc }); };
          var e1 = sv('Aluminium scaffold', G3.ev), G4 = officeContractGet(tS9, mk.job), e2 = sv('Aluminium scaffold', G4.ev);
          EQ('B9-2 contract: picker shows the quote type (blank); bad type refused; make writes it on the quote; list + view show it; edit = on its quote (same again = nothing changed)',
            [f3.sc, bad3, q3, r3.sc, G3.sc, G3.scTypes.length, e1.same === true, Q(s3.no).ScaffType, G4.sc, e2.same].join('|'), '|BADINPUT|scaffold type|Frame scaffold|Frame scaffold|Frame scaffold|4|false|Aluminium scaffold|Aluminium scaffold|true');
          // B9-3 challan picker
          var C9 = officeChallanList(tS9), cj = C9.jobs.filter(function (j) { return j.no === mk.job; })[0], cq = C9.quotes.filter(function (q) { return q.no === s1.no; })[0];
          EQ('B9-3 challan picker: job and quote carry the scaffold type', [cj && cj.sc, cq && cq.sc].join('|'), 'Aluminium scaffold|Tubular scaffold');
          // B9-4 track record
          var by = function (j) { return officeTrackList(tD9).rows.filter(function (x) { return x.job === j; })[0]; }, a4 = by(mk.job);
          var o4 = officeTrackSave(tD9, { src: 'Own', job: mk.job, sc: 'Ringlock scaffold', ev: a4.ev }), b4 = by(mk.job);
          var p4 = officeTrackSave(tD9, { src: 'Partner', partner: 'Pro25 Services', client: 'B9 Port', project: 'B9 Wharf', sc: 'Tubular scaffold', from: 2024, to: 2025 }), pr = officeTrackList(tD9).rows.filter(function (x) { return x.id === p4.id; })[0];
          var badT = E(function () { officeTrackSave(tD9, { src: 'Partner', partner: 'Pro25 Services', client: 'c', project: 'p', sc: 'Ringlock' }); });
          var t0 = { TRID: 'TR-9', Src: 'Partner' }, t1 = Object.assign({ ScaffType: '' }, t0);
          OTR_OPT_ = { amounts: false, partners: true, day: '2026-11-29', cols: ['client', 'project', 'type', 'period'] }; var sp = PDF_SPECS.Track(db, ''); OTR_OPT_ = null;
          var gs = sp.blocks.filter(function (b) { return b.t === 'grid'; }), go = gs[0], ix = go.rows.map(function (r) { return r[2]; }).indexOf('B9 frame') >= 0 ? 0 : -1;
          var hs = gs.map(function (g) { return g.cols.map(function (c) { return c.h; }).join('/'); }).join(' ; ');
          EQ('B9-4 track record: own row = the quote type (auto), typed override wins; partner row type; bad type refused; ev of a row without a type as before; B27: PDF has no Type column even when asked (scaffold type only on the quote), widths fit',
            [a4.sc, a4.auto.sc, b4.sc, !!o4.id, pr.sc, badT, oTrEv_(t0) === oTrEv_(t1), hs.indexOf('Type') < 0, go.cols.length, gs.every(function (g) { return !g.pics || !g.pics.filter(Boolean).length; }), go.cols.reduce(function (s, c) { return s + c.w; }, 0) <= 482,
              Object.keys(OB9_IMG_).join('/') === OB9_SC_.join('/'), OB9_SC_.every(function (k) { return /^\/9j\//.test(OB9_IMG_[k]); }), oB9Blob_('b9:x') === null].join('|'),
            'Aluminium scaffold|Aluminium scaffold|Ringlock scaffold|true|Tubular scaffold|BADINPUT|scaffold type|true|true|' + go.cols.length + '|true|true|true|true|true');
        } catch (e) { eq('B9 block crashed after ' + LAST, String(e && e.stack || e), ''); } })();
