        // ---- Batch 22 (1 Dec, harness only): B22-1 suggestions, B22-2 auto-fill on save, B22-3 Fill all (one save), B22-4 auto op, B22-5 Settings defaults, B22-6 last order
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          OB22_AUTO_ON_ = true;
          var em = ['b22d@t.com', 'b22s@t.com', 'b22v@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tD = add(em[0], oDir_()), tS = add(em[1], { SC: 2 }), tV = add(em[2], { SC: 1 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var T = function (f) { var n = LAST; try { f(); } catch (e) { eq('B22 crash after ' + (n || 'start').slice(0, 6), String(e && e.message || e).slice(0, 160), 'no crash'); } };
          var mine = ['TC-B22-1', 'TC-B22-2', 'TC-B22-3', 'TC-B22-4', 'TC-B22-5', 'TC-B22-6', 'TC-B22-7', 'TC-B22-8'];
          db.insert('Terms', [
            '[Description, e.g. access scaffolding to a façade], approx. [area] m² of scaffold face, working height [height] m.',
            '[Ringlock / tube and coupler scaffolding / aluminium mobile towers], complete with platforms and ties as designed.',
            'Within [__] working days of receipt of the signed work order.',
            'Before mobilisation the client shall provide a security deposit of BDT [amount], returned on final settlement.',
            'Any dispute on an invoice must be notified within [7] days of receipt.',
            'This offer is based on [drawings / site visit on date / client information].',
            'Extra hire is charged at BDT [rate] per week.',
            'Inspections at [weekly] intervals; minimum charge of BDT [amount] on cancellation.'].map(function (t, i) {
            return { ClauseID: mine[i], QuoteType: 'Rental', Section: '9', SectionTitle: 'B22 test', ClauseNo: '9.' + (i + 1), Title: 'B22 ' + (i + 1), Text: t, SortOrder: 9000 + i, Active: 'Yes' }; }));
          var base = function (o) { return Object.assign({ type: 'Rental', cust: 'CUST-0001', site: 'SITE-0001', attention: '', subject: 'B22 auto', date: '2026-11-20', valid: '2026-12-20', prep: '', adv: 30, vat: 'none', cash: true, sc: 'Ringlock scaffold',
            lines: [{ code: '', desc: 'Ringlock access scaffold', qty: 120, unit: 'm² / month', rate: 90, dim: { L: 20, W: '', H: 6, N: '' } }, { code: '', desc: 'Transport', qty: 2, unit: 'trip', rate: 5000 }] }, o || {}); };
          var U = function (s) { return String(s).replace(/^'+/, ''); }; // the harness keeps the sheet's text mark (a sheet drops it)
          var cl = function (v, id) { var o = null; v.terms.secs.forEach(function (s) { s.cl.forEach(function (c) { if (c.id === id) o = c; }); }); return o; };
          var no = '', v1 = null, v0 = null;
          T(function () {
            OB22_AUTO_ON_ = false; rc(); var s0 = officeQuoteSave(tS, base()); no = s0.no; v0 = s0.view; OB22_AUTO_ON_ = true;
            var g = v0.sug || {};
            EQ('B22-1 suggestions (view.sug): works from scaffold type + project, area 120 / height 6 from the 📐 lines, system from the type, start days blank (no setting), deposit blank, [7] kept, client information, a rate never, weekly',
              [JSON.stringify(g['TC-B22-1']), JSON.stringify(g['TC-B22-2']), JSON.stringify(g['TC-B22-3']), JSON.stringify(g['TC-B22-4']), JSON.stringify(g['TC-B22-5']), JSON.stringify(g['TC-B22-6']), JSON.stringify(g['TC-B22-7']), JSON.stringify(g['TC-B22-8']), cl(v0, 'TC-B22-1').st].join('|'),
              '["Ringlock scaffolding on hire for Tower A","120","6"]|["Ringlock scaffolding"]|[""]|[""]|["7"]|["client information"]|[""]|["weekly",""]|std');
          });
          T(function () {
            rc(); var F = officeQuoteForm(tS, no).quote, s1 = officeQuoteSave(tS, base({ no: no, ev: F.ev, subject: 'B22 auto 2' })); v1 = s1.view;
            var lg = db.rows('Log').filter(function (l) { return l.Action === 'Terms auto-filled' && String(l.Ref) === no; });
            EQ('B22-2 a save auto-fills what can be worked out (one write, logged); the rest stays red; the clause shows changed; the view after the save shows it',
              [String(lg[0] && lg[0].Details) === (v0.fill - v1.fill) + ' fields from the quote / settings', U(cl(v1, 'TC-B22-1').text), cl(v1, 'TC-B22-1').st, U(cl(v1, 'TC-B22-3').text), U(cl(v1, 'TC-B22-7').text), lg.length].join('|'),
              'true|Ringlock scaffolding on hire for Tower A, approx. 120 m² of scaffold face, working height 6 m.|changed|Within [__] working days of receipt of the signed work order.|Extra hire is charged at BDT [rate] per week.|1');
          });
          T(function () {
            var tv = function () { return oQTv_(db, oQRow_(db, no)); }, c3 = cl(v1, 'TC-B22-3'), c7 = cl(v1, 'TC-B22-7');
            var e1 = E(function () { rc(); officeQuoteTerm(tS, no, tv(), { k: 'fills', fills: [{ id: 'TC-B22-3', text: 'x' }, { id: 'TC-B22-3', text: 'y' }] }); });
            var e2 = E(function () { rc(); officeQuoteTerm(tS, no, tv(), { k: 'fills', fills: [] }); });
            var e3 = E(function () { rc(); officeQuoteTerm(tS, no, tv() + 1, { k: 'fills', fills: [{ id: 'TC-B22-3', text: 'x' }] }); });
            var e4 = E(function () { rc(); officeQuoteTerm(tV, no, tv(), { k: 'fills', fills: [{ id: 'TC-B22-3', text: 'x' }] }); });
            var e5b = E(function () { rc(); officeQuoteTerm(tS, no, tv(), { k: 'fills', fills: [{ id: 'TC-B22-3', text: 'Within {Nope} days.' }] }); });
            var n0 = db.rows('QuoteTerms').filter(function (r) { return String(r.QuoteNo) === no; }).length;
            rc(); var r = officeQuoteTerm(tS, no, tv(), { k: 'fills', fills: [{ id: 'TC-B22-3', text: c3.text.replace('[__]', '10') }, { id: 'TC-B22-7', text: c7.text.replace('[rate]', '1,500') }] });
            EQ('B22-3 Fill all = one save of many clauses: twice the same clause / none / stale / a view login / unknown field refused; then both filled, 2 fewer to fill, rows +2',
              [e1, e2, e3, e4, e5b, v1.fill - r.fill, U(cl(r, 'TC-B22-3').text), U(cl(r, 'TC-B22-7').text), db.rows('QuoteTerms').filter(function (x) { return String(x.QuoteNo) === no; }).length - n0].join('|'),
              'BADINPUT|fills|BADINPUT|fills|STALE|NOACCESS|BADINPUT|wording|2|Within 10 working days of receipt of the signed work order.|Extra hire is charged at BDT 1,500 per week.|2');
          });
          T(function () {
            var tv = function () { return oQTv_(db, oQRow_(db, no)); };
            var e1 = E(function () { rc(); officeQuoteTerm(tS, no, tv(), { k: 'auto' }); });
            rc(); var g = officeSetGet(tD), keys = g.f.filter(function (x) { return x.g === 'hire'; }).map(function (x) { return x.k; });
            rc(); var r = officeQuoteGet(tS, no);
            EQ('B22-4/5 Settings › Hire defaults has start days and handling %, no deposit / minimum charge (B52 r7: from the lines); auto with nothing to work out = NOAUTO; the save had filled both amounts',
              [['StartWorkingDays', 'ReturnHandlingPct'].every(function (k) { return keys.indexOf(k) >= 0; }), keys.indexOf('SecurityDepositTk') + keys.indexOf('CancelMinChargeTk'), e1, U(cl(r, 'TC-B22-4').text), U(cl(r, 'TC-B22-8').text), v1.fill - r.fill].join('|'),
              'true|-2|NOAUTO|Before mobilisation the client shall provide a security deposit of BDT {LineAmount}, returned on final settlement.|Inspections at weekly intervals; minimum charge of BDT {LineAmount} on cancellation.|2');
          });
          T(function () {
            var amt = function (v) { return v.terms.vars.filter(function (x) { return x.k === 'LineAmount'; })[0].tok; };
            var lines = function (qty) { return base().lines.map(function (l, i) { return i ? Object.assign({}, l, { qty: qty }) : l; }); };
            var save = function (qty) { rc(); var F = officeQuoteForm(tS, no).quote; return officeQuoteSave(tS, base({ no: no, ev: F.ev, subject: 'B22 auto 2', lines: lines(qty) })).view; };
            rc(); var a1 = amt(officeQuoteGet(tS, no)), v2 = save(4), a2 = amt(v2), spec = JSON.stringify(PDF_SPECS.Quote(db, no).blocks);
            rc(); officeQuoteTerm(tS, no, oQTv_(db, oQRow_(db, no)), { k: 'clause', id: 'TC-B22-4', text: 'Deposit of BDT 5,000 applies.' });
            var v3 = save(2);
            EQ('B52-12 "BDT [amount]" reads the lines, follows an edit, prints; a typed figure stays',
              [a1, a2, spec.indexOf('security deposit of BDT 30,800,') >= 0, U(cl(v3, 'TC-B22-4').text), amt(v3)].join('|'),
              '20,800|30,800|true|Deposit of BDT 5,000 applies.|20,800');
          });
          T(function () {
            rc(); var q0 = oQRow_(db, no); db.update('Quotes', q0, { Status: 'Sent' });
            var before = db.rows('QuoteTerms').filter(function (x) { return String(x.QuoteNo) === no; }).length;
            var n = oB22AfterSave_(e5, db, no, { email: em[1], staff: '' });
            db.update('Quotes', oQRow_(db, no), { Status: 'Draft' });
            rc(); var F = officeQuoteForm(tS, ''), L = F.last && F.last['CUST-0001'], F2 = officeQuoteForm(tS, no);
            EQ('B22-6 a Sent quote is never auto-filled; a new quote form gets each customer\'s last quote (advance / VAT / cash / scaffold type); an edit form gets none',
              [n, db.rows('QuoteTerms').filter(function (x) { return String(x.QuoteNo) === no; }).length === before, !!L, L && L.no === no, L && L.adv, L && L.vat, L && L.cash, L && L.sc, JSON.stringify(F2.last)].join('|'),
              '0|true|true|true|30|none|true|Ringlock scaffold|{}');
          });
          // tidy: the test clauses go (other quotes of type Rental keep their own terms)
          uiDelRows_(db, 'Terms', db.rows('Terms').filter(function (t) { return mine.indexOf(String(t.ClauseID)) >= 0; }));
        } catch (e) { eq('B22 crash after ' + (LAST || 'start').slice(0, 6), String(e && e.message || e).slice(0, 160), 'no crash'); } OB22_AUTO_ON_ = false; })();
