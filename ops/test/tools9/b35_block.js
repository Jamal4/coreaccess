        // ---- B35 (11 Dec, harness only): "Sent" = the document has a PDF. quote / invoice / PO save -> Sent; edit after Sent -> Draft until its new PDF; PDF failure stays Draft; Cancelled / Paid / Accepted never flip; challan unchanged; one-off upgrade.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b35h@t.com', 'b35a@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); e5.cdel('OSG_N:' + e); }); };
          var tH = add(em[0], { AC: 3, SC: 2, PR: 3, YW: 3 }), tA = add(em[1], { AC: 2, SC: 2, PR: 2, YW: 2 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } }, N = 0, nn = function () { return 'bthirtyfive' + (100000000000 + (++N)); };
          var logL = function (a, ref) { return db.rows('Log').filter(function (r) { return r.Action === a && String(r.Ref) === ref; }).map(function (r) { return String(r.Details); }); };
          var C = 'CUST-0351', QX = 'CAE/Q/2026/9351', QY = 'CAE/Q/2026/9352', QJ = 'CAE/Q/2026/9353', D = '2026-11-18', X = { CustID: C, SiteID: 'SITE-0351' };
          db.insert('Customers', [{ CustID: C, Name: 'B35 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: 'SITE-0351', CustID: C, Project: 'B35 site', Address: 'x' }]); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0351'));
          db.insert('Suppliers', [{ SupID: 'SUP-0351', Name: 'B35 Pipe Ltd', Status: 'Active' }]); db.insert('Items', [{ ItemCode: 'SV-B35', Name: 'B35 transport', Unit: 'trip', StockTracked: 'No', Status: 'Active' }]);
          [QX, QY, QJ].forEach(function (q) { testQuote_(db, q, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 1000]], X); });
          [QX, QY].forEach(function (q) { db.update('Quotes', must(db, 'Quotes', 'QuoteNo', q), { Status: 'Draft' }); });
          var Q = function (no) { return find(db.rows('Quotes'), 'QuoteNo', no); };
          var QT = function (t, no) { rc(); return officeQuoteForm(t, no, true).quote; };
          var QD = function (t, no, mut) { var f = QT(t, no), d = { no: f.no, ev: f.ev, type: f.type, cust: f.cust, site: f.site, attention: f.attention, subject: f.subject, date: f.date, valid: f.valid, prep: f.prep, adv: f.adv, vat: f.vat, cash: f.cash,
            lines: f.lines.map(function (l) { return { code: l.code, desc: l.desc, qty: l.qty, unit: l.unit, opt: l.opt, chosen: l.chosen, basis: l.basis, dim: l.dim, rate: l.rate }; }) }; if (mut) mut(d); return d; };
          var QC = function (t, no, mut, why) { rc(); return officeQuoteCorrect(t, QD(t, no, mut), why === undefined ? 'rate agreed again' : why); };
          var T2 = function (f) { try { f(); } catch (e) { eq('B35 crash after ' + (LAST || 'start').slice(0, 6), String(e && e.stack || e).replace(/\n\s+at /g, ' < ').slice(0, 600), 'no crash'); } };
          // B35-1 quote: Draft with no PDF stays Draft; a PDF failure keeps it Draft; the PDF turns it Sent (+ SentAt, one Log line); a second PDF does not log again
          T2(function () {
            var hasSA = db.headers('Quotes').indexOf('SentAt') >= 0, st0 = String(Q(QX).Status), b0 = boom; rc(); boom = true; var f1 = E(function () { officeQuotePdf(tH, QX); }); boom = b0;
            EQ('B35-1a Draft, no PDF: stays Draft; the PDF run failed (Drive down): still Draft, no link, no Sent line', [st0, f1 !== 'ok', String(Q(QX).Status), blank(Q(QX).PDF), logL('Sent (PDF made)', QX).length].join('|'), 'Draft|true|Draft|true|0');
            rc(); var r1 = officeQuotePdf(tH, QX), q1 = Q(QX);
            EQ('B35-1b PDF made: Sent + link + SentAt (when the column exists) + one Log line', [String(q1.Status), String(q1.PDF) === String(r1.url), hasSA ? !blank(q1.SentAt) : true, logL('Sent (PDF made)', QX).length].join('|'), 'Sent|true|true|1');
            rc(); officeQuotePdf(tH, QX); EQ('B35-1c the same PDF asked again: still Sent, still one Log line', [String(Q(QX).Status), logL('Sent (PDF made)', QX).length].join('|'), 'Sent|1');
          });
          // B35-2 edit after Sent: Rev + 1 and back to Draft until the new PDF is made (which turns it Sent again)
          T2(function () {
            var d = QD(tH, QX, function (d) { d.lines[0].qty = 11; }), rv0 = num(Q(QX).Rev) || 0; rc(); officeQuoteSave(tH, d);
            EQ('B35-2a edited after Sent: Draft, Rev + 1', [String(Q(QX).Status), num(Q(QX).Rev) - rv0].join('|'), 'Draft|1');
            rc(); officeQuotePdf(tH, QX); EQ('B35-2b its new PDF: Sent again, a second Log line', [String(Q(QX).Status), logL('Sent (PDF made)', QX).length].join('|'), 'Sent|2');
          });
          // B35-3 invoice (Draft -> Sent with its PDF, the invoice's numbers refreshed) and PO (same); a cancelled / paid document never flips
          T2(function () {
            var JY = quoteToJob(db, QY), inv = officeInvMake(tA, { nonce: nn(), job: JY, kind: 'quote', date: D }).nos[0], I = function () { return find(db.rows('Invoices'), 'InvNo', inv); };
            EQ('B35-3a invoice made: Draft, no PDF', [String(I().Status), blank(I().PDF)].join('|'), 'Draft|true');
            rc(); var ri = officeInvPdf(tA, inv); EQ('B35-3b invoice PDF: Sent + link + one Log line', [String(I().Status), String(I().PDF) === String(ri.url), logL('Sent (PDF made)', inv).length].join('|'), 'Sent|true|1');
            rc(); var po = officePoSave(tA, { nonce: nn(), sup: 'SUP-0351', date: '2026-11-18', to: 'LOC-YARD', vat: 15, notes: 'B35', lines: [{ item: 'SV-B35', qty: 1, unit: 'trip', rate: 2000 }] }).no, P = function () { return find(db.rows('POs'), 'PONo', po); };
            EQ('B35-3c PO saved: Draft', String(P().Status), 'Draft'); rc(); officePoPdf(tA, po);
            EQ('B35-3d PO PDF: Sent + one Log line; Mark sent on a Sent PO refused', [String(P().Status), logL('Sent (PDF made)', po).length, E(function () { rc(); officePoSend(tA, po, oB10PoEv_(db, P())); })].join('|'), 'Sent|1|POSTATE|Sent');
          });
          // B35-4 the helper itself: only Draft / blank turns Sent; every other status, a challan and a table without Status stay as they are
          T2(function () {
            db.insert('Proformas', [{ PINo: 'CAE/PI/2026/951', Status: 'Draft' }, { PINo: 'CAE/PI/2026/952', Status: 'Cancelled' }, { PINo: 'CAE/PI/2026/953', Status: 'Part paid' }, { PINo: 'CAE/PI/2026/954', Status: '' }]);
            var P = function (n) { return find(db.rows('Proformas'), 'PINo', n); }, up = ['951', '952', '953', '954'].map(function (s) { var n = 'CAE/PI/2026/' + s; return oSentPut_(db, 'Proformas', P(n), 'https://x/pi' + s); });
            EQ('B35-4a PI: Draft + blank -> Sent; Cancelled / Part paid unchanged (the link is still saved)', [up.join(','), ['951', '952', '953', '954'].map(function (s) { return String(P('CAE/PI/2026/' + s).Status); }).join(','), ['951', '952'].map(function (s) { return String(P('CAE/PI/2026/' + s).PDF); }).join(',')].join('|'), 'true,false,false,true|Sent,Cancelled,Part paid,Sent|https://x/pi951,https://x/pi952');
            EQ('B35-4b a challan and a receipt are not in the rule (challan: posting decides Draft / Posted)', [B35_TAB_.Challans === 1, B35_TAB_.Payments === 1, B35_TAB_.Quotes === 1, B35_TAB_.Notes === 1, B35_TAB_.RFQs === 1].join(','), 'false,false,true,true,true');
          });
          // B35-5 one-off upgrade: preview changes nothing; apply turns exactly the Draft documents that have a PDF into Sent; the four live records are never listed
          T2(function () {
            db.insert('Proformas', [{ PINo: 'CAE/PI/2026/955', Status: 'Draft', PDF: 'https://x/old955' }, { PINo: 'CAE/PI/2026/956', Status: 'Draft' }]);
            var P = function (n) { return find(db.rows('Proformas'), 'PINo', n); }, pv = oSentUpgrade_(db, false).map(function (x) { return x.no; });
            EQ('B35-5a preview lists the Draft with a PDF only, changes nothing, never a protected number', [pv.indexOf('CAE/PI/2026/955') >= 0, pv.indexOf('CAE/PI/2026/956') < 0, String(P('CAE/PI/2026/955').Status), B35_KEEP_.some(function (k) { return pv.indexOf(k) >= 0; })].join('|'), 'true|true|Draft|false');
            var ap = oSentUpgrade_(db, true).map(function (x) { return x.no; });
            EQ('B35-5b apply: the listed ones are Sent now, the one without a PDF is still Draft, a second run finds nothing', [String(P('CAE/PI/2026/955').Status), String(P('CAE/PI/2026/956').Status), ap.indexOf('CAE/PI/2026/955') >= 0, oSentUpgrade_(db, false).length, B35_KEEP_.join(',')].join('|'), 'Sent|Draft|true|0|CAE/J/2026/001,CAE/PI/2026/001,CAE/INV/2026/001,CAE/PO/2026/001');
          });
        } catch (e) { eq('B35 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
