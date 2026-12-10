        // ---- B34 CodeRabbit round (10 Dec, harness only): one check per fix of the review of the whole B31-B34 stack (draft PR #67).
        // CR-1 receipt (live refund, net allocation, refund bound to the receipt version + cash cap), CR-2 quote site, CR-3 PI revise (Replaces in the insert, advance-invoice chain, advance line kept),
        // CR-4 PI amount vs the new quote, CR-5 invoice (advance available, customer + job together, net guard, unchanged lines), CR-6 credit note job, CR-7 PO line ids, CR-8 stock-in resume + precision,
        // CR-9 audit scope, CR-10 reasons >= 5, CR-11 sweep who + audit flag, CR-12 quote line swap logged
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b34ch@t.com', 'b34ca@t.com', 'b34cl@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); e5.cdel('OSG_N:' + e); }); };
          var tH = add(em[0], { AC: 3, SC: 2, PR: 3, YW: 3 }), tA = add(em[1], { AC: 2, SC: 2, PR: 2, YW: 2 }), tL = add(em[2], { AC: 1 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } }, N = 0, nn = function () { return 'bthirtyfourcr' + (100000000000 + (++N)); }, R2 = function (n) { return Math.round(n * 100) / 100; };
          var T2 = function (f) { try { f(); } catch (e) { eq('B34cr crash after ' + (LAST || 'start').slice(0, 8), String(e && e.stack || e).replace(/\n\s+at /g, ' < ').slice(0, 600), 'no crash'); } };
          var IM = function (t, x) { rc(); return officeInvMake(t, Object.assign({ nonce: nn() }, x)); }, RS = function (t, x) { rc(); return officeRcSave(t, Object.assign({ nonce: nn() }, x)); };
          var INV = function (n) { return find(db.rows('Invoices'), 'InvNo', n); }, PAY = function (n) { return find(db.rows('Payments'), 'PayID', n); }, NT = function (n) { return find(db.rows('Notes'), 'NoteNo', n); }, PI = function (n) { return find(db.rows('Proformas'), 'PINo', n); };
          var II = function (n) { return officeArList(tH).invs.filter(function (i) { return i.no === n; })[0]; };
          var COR = function (t, no, d, why) { rc(); return officeInvCorrect(t, no, oB32InvEv_(db, INV(no)), d, why === undefined ? 'rates agreed lower' : why); };
          var RCOR = function (t, id, d, why) { rc(); return officeRcCorrect(t, id, oB32RcEv_(db, PAY(id)), d, why === undefined ? 'typed wrong' : why); };
          var REL = function (t, id, mv, why) { rc(); return officeRcRelease(t, id, oB32RcEv_(db, PAY(id)), mv, why === undefined ? 'put on the wrong invoice' : why); };
          var NCOR = function (t, no, d, why) { rc(); return officeNoteCorrect(t, no, oB32NoteEv_(NT(no)), d, why === undefined ? 'agreed again' : why); };
          var PCOR = function (t, no, d, why) { rc(); return officePiCorrect(t, no, oB31Ev_(PI(no)), d, why === undefined ? 'wrong amount typed' : why); };
          var REV = function (t, no, d, why) { rc(); return officePiRevise(t, no, oB31Ev_(PI(no)), d, why === undefined ? 'cash received differs' : why); };
          var RF = function (id, x) { rc(); return officeRcRefund(tH, Object.assign({ nonce: nn(), id: id, ev: oB32RcEv_(db, PAY(id)), date: '2026-11-18', amt: 200, method: 'Bank transfer', ref: 'RF-CR-1', bank: 'BRAC', reason: 'customer overpaid, refunded' }, x)); };
          var logL = function (a, ref) { return db.rows('Log').filter(function (r) { return r.Action === a && String(r.Ref) === ref; }).map(function (r) { return String(r.Details); }); };
          var C = 'CUST-0961', C2 = 'CUST-0962', D = '2026-11-18', X = { CustID: C, SiteID: 'SITE-0961' }, X2 = { CustID: C2, SiteID: 'SITE-0962' };
          db.insert('Customers', [{ CustID: C, Name: 'B34cr Client', PaymentDays: 10, Status: 'Active' }, { CustID: C2, Name: 'B34cr Two', Status: 'Active' }]);
          db.insert('Sites', [{ SiteID: 'SITE-0961', CustID: C, Project: 'B34cr site', Address: 'x' }, { SiteID: 'SITE-0962', CustID: C2, Project: 'B34cr site two', Address: 'y' }]); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0961')); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0962'));
          var qn = 7950, mkq = function (ex, rate, qty) { var no = 'CAE/Q/2026/' + (++qn); testQuote_(db, no, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', qty || 10, 1, rate || 1000]], ex || X); return no; };
          var withFail = function (tab, f) { var own = Object.prototype.hasOwnProperty.call(db, 'update'), u0 = db.update, fail = true; db.update = function (t) { if (t === tab && fail) { fail = false; throw new Error('SIMFAIL'); } return u0.apply(this, arguments); }; try { return f(); } finally { if (own) db.update = u0; else delete db.update; } };
          // CR-1 receipt
          T2(function () {
            var JE = quoteToJob(db, mkq()), K = IM(tA, { job: JE, kind: 'quote', date: D }).nos[0], tot = II(K).tot;
            var r = RS(tA, { cust: C, date: D, method: 'Cash', amt: R2(tot + 600), alloc: [{ type: 'INV', no: K, amt: tot }] }).id;
            EQ('CR-1a customer change refused while the receipt sits on an invoice', E(function () { RCOR(tH, r, { cust: C2 }); }), 'RCPARTY|' + K);
            REL(tH, r, [{ type: 'INV', no: K, amt: 100, to: 'acct' }]);
            EQ('CR-1b a partial release still blocks (net 100 stays on it)', E(function () { RCOR(tH, r, { cust: C2 }); }), 'RCPARTY|' + K);
            REL(tH, r, [{ type: 'INV', no: K, amt: R2(tot - 100), to: 'acct' }]);
            var f = RF(r, {});
            EQ('CR-1c fully released (net 0) no longer blocks, but a live refund of 200 does', E(function () { RCOR(tH, r, { cust: C2 }); }), 'RCREFUND|200');
            rc(); officeRfCancel(tH, f.rf, 'refund recorded twice'); RCOR(tH, r, { cust: C2 });
            EQ('CR-1d refund cancelled: the customer changes', PAY(r).PartyID, C2);
            var r2 = RS(tA, { cust: C, date: D, method: 'Cash', amt: 1000 }).id, ev0 = oB32RcEv_(db, PAY(r2)), n1 = nn();
            EQ('CR-1e a refund is bound to the receipt as reviewed: no ev / an old ev = STALE; the right ev passes', [E(function () { rc(); officeRcRefund(tH, { nonce: nn(), id: r2, date: D, amt: 100, method: 'Cash', ref: '', bank: '', reason: 'paid back' }); }), E(function () { rc(); officeRcRefund(tH, { nonce: nn(), id: r2, ev: 1, date: D, amt: 100, method: 'Cash', ref: '', bank: '', reason: 'paid back' }); }), E(function () { RF(r2, { nonce: n1, ev: ev0, amt: 100, method: 'Cash', ref: '', bank: '' }); })].join(), 'STALE,STALE,ok');
            var again = RF(r2, { nonce: n1, ev: ev0, amt: 100, method: 'Cash', ref: '', bank: '' });
            EQ('CR-1f a retry of the saved refund (same nonce, old ev) is answered first: the same refund, one row', [again.again === true, db.rows('Refunds').filter(function (x) { return x.Nonce === n1; }).length].join('|'), 'true|1');
            var r3 = RS(tA, { cust: C, date: D, method: 'Cash', amt: 900, vds: 135, m66: true }).id, l3 = officeArList(tH).rcs.filter(function (x) { return x.id === r3; })[0];
            EQ('CR-1g certified VAT withheld is credit for invoices, never cash: free 1035, refundable 900; 1035 refused (NOFREE|900), 900 goes', [l3.free, l3.cash, E(function () { RF(r3, { amt: 1035, method: 'Cash', ref: '', bank: '' }); }), E(function () { RF(r3, { amt: 900, method: 'Cash', ref: '', bank: '' }); })].join(), '1035,900,NOFREE|900,ok');
          });
          // CR-2 a quote's customer + site move its contract; refused while a challan of the job is posted
          T2(function () {
            var QD = function (t, no, mut) { rc(); var f = officeQuoteForm(t, no, true).quote, d = { no: f.no, ev: f.ev, type: f.type, cust: f.cust, site: f.site, attention: f.attention, subject: f.subject, date: f.date, valid: f.valid, prep: f.prep, adv: f.adv, vat: f.vat, cash: f.cash, lines: f.lines.map(function (l) { return { code: l.code, desc: l.desc, qty: l.qty, unit: l.unit, opt: l.opt, chosen: l.chosen, basis: l.basis, dim: l.dim, rate: l.rate }; }) }; if (mut) mut(d); return d; };
            var QC = function (no, mut, why) { var d = QD(tH, no, mut); rc(); return officeQuoteCorrect(tH, d, why === undefined ? 'wrong client picked' : why); };
            var qa = mkq(), ja = quoteToJob(db, qa), qb = mkq(), jb = quoteToJob(db, qb);
            QC(qa, function (d) { d.cust = C2; d.site = 'SITE-0962'; });
            var J = function (n) { return find(db.rows('Jobs'), 'JobNo', n); };
            EQ('CR-2a quote moved to customer two + site two: its contract follows with both', [J(ja).CustID, J(ja).SiteID].join('|'), C2 + '|SITE-0962');
            db.insert('Challans', { ChallanNo: 'DC-CR-1', JobNo: jb, Status: 'Posted' });
            EQ('CR-2b a posted challan of the job: the site change is refused (QSITE) and nothing moves', [E(function () { QC(qb, function (d) { d.cust = C2; d.site = 'SITE-0962'; }); }), J(jb).CustID, J(jb).SiteID, find(db.rows('Quotes'), 'QuoteNo', qb).CustID].join('|'), 'QSITE|' + jb + '|' + C + '|SITE-0961|' + C);
            // CR-12 two rates swapped: the total stays, the log names both lines
            var qs = 'CAE/Q/2026/' + (++qn); testQuote_(db, qs, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 1000], ['TC-TUBE-3', 'Tube 3 m', 'pc', 10, 1, 2000]], X); quoteToJob(db, qs);
            QC(qs, function (d) { var a = d.lines[0].rate; d.lines[0].rate = d.lines[1].rate; d.lines[1].rate = a; }, 'rates were swapped');
            var lg = logL('Correct quote', qs)[0] || '';
            EQ('CR-12 swapping two rates (same total) is in the log: line 1 and line 2, before → after', [/line 1 rate: 1000 → 2000/.test(lg), /line 2 rate: 2000 → 1000/.test(lg), /rates were swapped/.test(lg)].join('|'), 'true|true|true');
          });
          // CR-3 PI revise + advance invoice
          T2(function () {
            var qg = mkq(), jg = quoteToJob(db, qg), P = quoteToPI(db, qg, { amount: 1000, date: new Date(2026, 10, 10) });
            RS(tA, { cust: C, date: D, method: 'Cash', amt: 300, alloc: [{ type: 'PI', no: P, amt: 300 }] });
            var n0 = db.rows('Proformas').length, e1 = withFail('Proformas', function () { return E(function () { REV(tH, P, { amt: 600 }); }); }), np = db.rows('Proformas').filter(function (z) { return String(z.Replaces) === P; });
            EQ('CR-3a a revise stopped half-way leaves ONE new PI that already names the old one (written by the insert)', [e1 !== 'ok', db.rows('Proformas').length - n0, np.length, PI(P).Status !== 'Cancelled'].join('|'), 'true|1|1|true');
            var rv = REV(tH, P, { amt: 600 });
            EQ('CR-3b the retry finishes the same PI: no second one, old Cancelled + ReplacedBy, the 300 moved', [rv.no === np[0].PINo, db.rows('Proformas').length - n0, PI(P).Status, PI(P).ReplacedBy === rv.no, allocSum_(db, 'PI', rv.no), allocSum_(db, 'PI', P)].join('|'), 'true|1|Cancelled|true|300|0');
            var qh = mkq(), jh = quoteToJob(db, qh), P2 = quoteToPI(db, qh, { amount: 1000, date: new Date(2026, 10, 10) }), iv = invoiceFromPI(db, jh, P2).no, rv2 = REV(tH, P2, { amt: 800 });
            EQ('CR-3c a revised PI keeps the advance invoice of the one it replaced: still invoiced, never offered again', [piInvoiced_(db, rv2.no) === iv, piInvoiced_(db, P2) === iv, oArPis_(db, find(db.rows('Jobs'), 'JobNo', jh)).some(function (p) { return p.no === rv2.no; })].join('|'), 'true|true|false');
            var l0 = oB32Lines_(db, iv)[0], asIn = function (desc) { return [{ desc: desc, unit: oUncell_(l0.Unit), qty: num(l0.Qty), months: blank(l0.Months) ? '' : num(l0.Months), rate: num(l0.Rate) }]; };
            EQ('CR-3d the advance line must keep its proforma no.: reworded without it refused; with it (and more text) accepted', [E(function () { COR(tH, iv, { lines: asIn('Advance, reworded') }); }).replace(P2, 'PI'), E(function () { COR(tH, iv, { lines: asIn('Advance as per Proforma ' + P2 + ' (agreed)') }); })].join(), 'BADINPUT|line 1 keeps the proforma no. PI,ok');
          });
          // CR-4 a PI moved to a quote that caps it lower
          T2(function () {
            var qa = mkq(), qs = mkq(X, 100, 1); quoteToJob(db, qa); var P = quoteToPI(db, qa, { amount: 800, date: new Date(2026, 10, 10) });
            EQ('CR-4 PI of Tk 800 moved (amount omitted) to a quote worth far less: refused, PI unchanged', [E(function () { PCOR(tH, P, { quote: qs }); }), num(PI(P).Amount), PI(P).QuoteNo === qa].join('|'), 'BADINPUT|amount above the contract value|800|true');
          });
          // CR-5 invoice
          T2(function () {
            var j1 = quoteToJob(db, mkq()), jy = quoteToJob(db, mkq(X2)), K = IM(tA, { job: j1, kind: 'quote', date: D }).nos[0];
            EQ('CR-5a advance set off above what the job holds (none) refused', E(function () { COR(tH, K, { adv: 500 }); }), 'BADINPUT|advance set off above the advance available on the job (Tk 0)');
            var rK = RS(tA, { cust: C, date: D, method: 'Cash', amt: 100, alloc: [{ type: 'INV', no: K, amt: 100 }] }).id;
            EQ('CR-5b customer only (job stays) refused: the job belongs to the old customer; customer + job of the other customer blocked by the receipt on it', [E(function () { COR(tH, K, { cust: C2 }); }), E(function () { COR(tH, K, { cust: C2, job: jy }); })].join(), 'PARTYRCT|' + rK + ',PARTYRCT|' + rK);
            REL(tH, rK, [{ type: 'INV', no: K, amt: 100, to: 'acct' }]);
            EQ('CR-5c customer only after a FULL release: refused for the job (net guard passes first); customer + its job moves', [E(function () { COR(tH, K, { cust: C2 }); }), E(function () { COR(tH, K, { cust: C2, job: jy }); }), INV(K).CustID, INV(K).JobNo === jy].join(), 'BADINPUT|job (it belongs to another customer),ok,' + C2 + ',true');
            // unchanged lines (hire billing can store a negative quantity / a 3-decimal rate) stay valid when only the due date changes
            var j2 = quoteToJob(db, mkq()), K2 = IM(tA, { job: j2, kind: 'quote', date: D }).nos[0]; db.insert('InvoiceLines', { LineID: nextIds(db, 'IL', 1)[0], InvNo: K2, ItemCode: '', Description: 'Hire adjustment', Unit: 'pc', Qty: -0.5, Months: '', Rate: 12.345 });
            var same = oB32Lines_(db, K2).map(function (l) { return { desc: oUncell_(l.Description), unit: oUncell_(l.Unit), qty: num(l.Qty), months: blank(l.Months) ? '' : num(l.Months), rate: num(l.Rate) }; });
            EQ('CR-5d only the due date changes while a stored line has a negative quantity / 3-decimal rate: accepted, line untouched', [E(function () { COR(tH, K2, { due: '2026-12-20', lines: same }); }), oDay_(INV(K2).DueDate), oB32Lines_(db, K2).length, num(oB32Lines_(db, K2)[1].Qty), num(oB32Lines_(db, K2)[1].Rate)].join(), 'ok,2026-12-20,2,-0.5,12.345');
          });
          // CR-6 a credit note moved to another invoice takes that invoice's job
          T2(function () {
            var ja = quoteToJob(db, mkq()), jb = quoteToJob(db, mkq()), Ka = IM(tA, { job: ja, kind: 'quote', date: D }).nos[0], Kb = IM(tA, { job: jb, kind: 'quote', date: D }).nos[0];
            db.update('Invoices', INV(Kb), { Status: 'Sent' }); db.update('Invoices', INV(Ka), { Status: 'Sent' }); rc(); officeCnMake(tA, { nonce: nn(), inv: Ka, date: D, amt: 115, reason: 'x y' });
            var cn = db.rows('Notes').filter(function (n) { return String(n.InvNo) === Ka && n.Kind === 'CN'; })[0].NoteNo; NCOR(tH, cn, { inv: Kb });
            EQ('CR-6 credit note moved to the other invoice: InvNo and JobNo both follow (job P/L)', [NT(cn).InvNo === Kb, oUncell_(NT(cn).JobNo) === jb, /JobNo: /.test(logL('Correct credit note', cn)[0] || '')].join('|'), 'true|true|true');
          });
          // CR-7 PO line ids
          T2(function () {
            rc(); var P = officePoSave(tA, { nonce: nn(), sup: 'SUP-0331', date: D, to: 'LOC-YARD', vat: 15, notes: 'B34cr', lines: [{ item: 'TC-TUBE-3', qty: 10, rate: 900 }] }).no; rc(); officePoSend(tA, P, oB10PoEv_(db, find(db.rows('POs'), 'PONo', P)));
            var l = oB10PoLines_(db, P)[0], one = { id: String(l.LineID), item: oUncell_(l.ItemCode), desc: oUncell_(l.Description), unit: oUncell_(l.Unit), qty: 6, rate: 900 };
            EQ('CR-7 the same existing PO line id twice is refused before any quantity is totalled', E(function () { rc(); officePoCorrect(tH, P, oB10PoEv_(db, find(db.rows('POs'), 'PONo', P)), { lines: [one, Object.assign({}, one)] }, 'listed twice by mistake'); }), 'BADINPUT|a line listed twice');
          });
          // CR-8 stock-in: a correction whose moves committed but whose header write failed is finished by the retry (no second move); 3-decimal quantities reverse exactly
          T2(function () {
            db.insert('Locations', [{ LocID: 'LOC-CR', Name: 'CR yard', Type: 'Yard', Status: 'Active' }]); db.insert('Items', [{ ItemCode: 'RM-CR', Name: 'CR plate', Unit: 'kg', StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'RM-CR2', Name: 'CR rod', Unit: 'kg', StockTracked: 'Yes', Status: 'Active' }]);
            var at = function (c) { return Math.round((((oStQty_(db)[c] || {})['LOC-CR']) || 0) * 1000) / 1000; };
            rc(); var g = officeStockIn(tH, { for: 'Own stock', nonce: nn(), date: D, item: 'RM-CR', qty: 100, unit: 'kg', loc: 'LOC-CR', cost: 50, ref: 'CR-IN' }).no;
            var G = function () { return find(db.rows('StockIns'), 'GRNNo', g); }, GC = function (d, why) { rc(); return officeStockInCorrect(tH, g, oB33GrnEv_(G()), d, why); };
            var e1 = withFail('StockIns', function () { return E(function () { GC({ qty: 120 }, 'weighbridge says 120'); }); });
            EQ('CR-8a the +20 move committed, the header write failed: ledger 120, header still 100', [e1 !== 'ok', at('RM-CR'), num(G().Qty)].join('|'), 'true|120|100');
            GC({ qty: 120 }, 'weighbridge says 120');
            EQ('CR-8b the retry writes the header and posts NO second move: stock 120, header 120, one GRN-Correct move, Rev 1', [at('RM-CR'), num(G().Qty), db.rows('StockMoves').filter(function (v) { return String(v.RefNo) === g && v.RefType === 'GRN-Correct'; }).length, num(G().Rev)].join('|'), '120|120|1|1');
            rc(); var g2 = officeStockIn(tH, { for: 'Own stock', nonce: nn(), date: D, item: 'RM-CR2', qty: 1.001, unit: 'kg', loc: 'LOC-CR', cost: 10, ref: 'CR-IN2' }).no;
            rc(); officeStockInCorrect(tH, g2, oB33GrnEv_(find(db.rows('StockIns'), 'GRNNo', g2)), { qty: 1.004 }, 'weighed again'); rc(); officeStockInCancel(tH, g2, 'delivery refused');
            EQ('CR-8c 1.001 corrected to 1.004 then cancelled: nothing is left in stock (reversal at 3 decimals)', at('RM-CR2'), 0);
          });
          // CR-9 audit scope, CR-10 reasons, CR-11 sweep
          T2(function () {
            log_(db, 'Setting changed', 'BankName', 'Old Bank → New Bank, see CAE/PI/2026/777');
            EQ('CR-9 audit: a settings key is not a document (refused); a Log line of a setting that names a document is never returned', [E(function () { rc(); officeAudit(tH, 'BankName'); }), E(function () { rc(); officeAudit(tH, 'Old Bank'); }), (function () { rc(); return officeAudit(tH, 'CAE/PI/2026/777').n; })()].join(), 'BADINPUT|document no.,BADINPUT|document no.,0');
            var j = quoteToJob(db, mkq()), K = IM(tA, { job: j, kind: 'quote', date: D }).nos[0];
            EQ('CR-10 a correction reason needs 5 characters: 4 refused, 5 accepted', [E(function () { COR(tH, K, { m63: 'Z-9' }, 'abcd'); }), E(function () { COR(tH, K, { m63: 'Z-9' }, 'abcde'); })].join(), 'BADINPUT|reason (at least 5 characters),ok');
            rc(); var sw = officeSweep(tH), sl = (function () { rc(); return officeSweep(tL); })();
            EQ('CR-11 sweep: every row names who may correct it; the audit flag is true for a money login, false for AC level 1', [sw.every(function (x) { return x.who && x.who.length > 0; }), sw[0].who, sw.every(function (x) { return x.aud === true; }), sl.every(function (x) { return x.aud === false; })].join('|'), 'true|Director or Accounts level 3|true|true');
          });
        } catch (e) { eq('B34cr block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
