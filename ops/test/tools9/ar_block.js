        // ---- AC2 (28 Nov, harness only): invoices + customer receipts. AR-1 access, AR-2 advance PI + receipt, AR-3 hire invoice + retry + advance set off,
        // AR-4 vendor rental billed, AR-5 stages, AR-6 from quote, AR-7 send, AR-8 cancel rules, AR-9 receipt inputs, AR-10 VDS + 6.6, AR-11 cheque, AR-12 cancel receipt,
        // AR-13 a half-done receipt finishes once, AR-14 no hire rate, AR-15 PDFs, AR-16 list
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['ard@t.com', 'ar2@t.com', 'ar1@t.com', 'arh@t.com', 'arx@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tD = add(em[0], oDir_()), tA = add(em[1], { AC: 2 }), tV = add(em[2], { AC: 1 }), tH = add(em[3], { AC: 3 }), tX = add(em[4], { SC: 2, PR: 2 });
          var E = function (f) { return String(err(f)).split('|').slice(0, 2).join('|'); }, N = 0, nn = function () { return 'arnonce' + (100000000000 + (++N)); };
          var IM = function (t, x) { rc(); return officeInvMake(t, Object.assign({ nonce: nn() }, x)); }, RS = function (t, x) { rc(); return officeRcSave(t, Object.assign({ nonce: nn() }, x)); }, LI = function (t) { return officeArList(t || tA); };
          var inv = function (n) { return find(db.rows('Invoices'), 'InvNo', n); }, pay = function (id) { return find(db.rows('Payments'), 'PayID', id); }, I = function (n) { return LI().invs.filter(function (i) { return i.no === n; })[0]; };
          var T = function (f) { var n = LAST; try { f(); } catch (e) { eq('AR crash after ' + (n || 'start').slice(0, 6), String(e && e.message || e).slice(0, 160), 'no crash'); } };
          var C = 'CUST-0971', C2 = 'CUST-0972', QH = 'CAE/Q/2026/971', QV = 'CAE/Q/2026/972', QM = 'CAE/Q/2026/973', QS = 'CAE/Q/2026/974', QR = 'CAE/Q/2026/975';
          db.insert('Customers', [{ CustID: C, Name: 'AR Client', PaymentDays: 10, Status: 'Active' }, { CustID: C2, Name: 'AR Two', Status: 'Active' }]);
          db.insert('Sites', { SiteID: 'SITE-0971', CustID: C, Project: 'AR site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0971'));
          var X = { CustID: C, SiteID: 'SITE-0971' };
          testQuote_(db, QH, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 90], ['SV-TRANS', 'Transport', 'trip', 1, '', 3000]], X);
          testQuote_(db, QV, 'Rental', [['BD-ST-207', 'Steel board 2.07 m', 'pc', 20, 1, 40]], X);
          testQuote_(db, QM, 'Project', [['SV-ERECT', 'Scaffold erection + dismantle', 'm²', 100, '', 200, 'Milestone']], X);
          testQuote_(db, QS, 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 1250]], X);
          testQuote_(db, QR, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 1, 1, 90]], X);
          var JH = quoteToJob(db, QH), JV = quoteToJob(db, QV), JM = quoteToJob(db, QM), JS = quoteToJob(db, QS), JR = quoteToJob(db, QR);
          var top = function (c, q) { return { ItemCode: c, Qty: Math.max(0, -stockAt(db, c, LOC.YARD)) + q }; }; postOpeningStock(db, [top('RL-STD-20', 50), top('TC-TUBE-3', 50)], new Date(2026, 8, 1));
          postChallan(db, createChallan(db, { jobNo: JH, date: '01-Oct-2026', lines: [{ itemCode: 'RL-STD-20', qty: 10 }] }));
          postChallan(db, createChallan(db, { jobNo: JR, date: '01-Nov-2026', lines: [{ itemCode: 'TC-TUBE-3', qty: 2 }] }));
          ['MatSource', 'SupID', 'SupplierRef'].forEach(function (c) { db.ensureColumn('Challans', c); });
          var vc = createChallan(db, { jobNo: JV, date: '05-Nov-2026', fromLoc: LOC.SUPPLIER, lines: [{ itemCode: 'BD-ST-207', qty: 20 }] }); db.update('Challans', must(db, 'Challans', 'ChallanNo', vc), { MatSource: 'Vendor', SupID: 'SUP-0001' }); postChallan(db, vc);
          var D = '2026-11-18', PIH;
          // AR-1 access
          T(function () {
            EQ('AR-1a SC / PR login cannot see', E(function () { LI(tX); }), 'NOACCESS');
            EQ('AR-1b AC view sees, cannot make', [LI(tV).can.make, E(function () { IM(tV, { job: JH, kind: 'hire', date: D }); }), E(function () { RS(tV, { cust: C, date: D, method: 'Bank transfer', amt: 5 }); })].join(), 'false,NOACCESS,NOACCESS');
            EQ('AR-1c AC staff: no head actions', [LI().can.make, LI().can.head, LI(tH).can.head, E(function () { officeInvCancel(tA, 'CAE/INV/2026/001', 1, 'x'); }), E(function () { officeRcCancel(tA, 'CAE/MR/2026/001', 'x'); }), E(function () { officeRcCheque(tA, 'CAE/MR/2026/001', 'Dishonoured'); })].join(), 'true,false,true,NOACCESS,NOACCESS,NOACCESS');
          });
          // AR-2 advance: PI on the rental job, receipt picked onto it
          var r0;
          T(function () {
            PIH = quoteToPI(db, QH, { amount: 1000, date: new Date(2026, 9, 1) });
            var l = LI(), p = l.pis.filter(function (x) { return x.no === PIH; })[0], cu = l.custs.filter(function (c) { return c.id === C; })[0];
            EQ('AR-2a open PI listed + advance owed', [p.bal, p.job, cu.adv, cu.owed].join(), '1000,' + JH + ',1000,0');
            r0 = RS(tA, { cust: C, date: '2026-10-02', method: 'Bank transfer', ref: 'TT-1', amt: 1000, alloc: [{ type: 'PI', no: PIH, amt: 1000 }] }).id;
            EQ('AR-2b MR + PI paid', [/^CAE\/MR\/2026\/\d{3}$/.test(r0), pay(r0).Direction, pay(r0).PartyType, pay(r0).ChequeStatus, pay(r0).MadeBy, find(db.rows('Proformas'), 'PINo', PIH).Status].join(), 'true,In,Customer,NA,ar2,Paid');
          });
          // AR-3 hire: two periods up to the date, advance set off once, retry = the same invoices, then nothing more to bill
          var H1, H2, kH = nn();
          T(function () {
            rc(); var r = officeInvMake(tA, { nonce: kH, job: JH, kind: 'hire', date: D }); H1 = r.nos[0]; H2 = r.nos[1];
            var a = inv(H1), b = inv(H2), la = db.rows('InvoiceLines').filter(function (x) { return x.InvNo === H1; });
            EQ('AR-3a two hire invoices', [r.nos.length, a.Kind, b.Kind, a.MadeBy, a.Status, oDay_(a.PeriodFrom), la.length].join(), '2,Hire,Hire,ar2,Draft,2026-10-01,2');
            EQ('AR-3b advance set off on the first', [num(a.AdvanceAdjusted), num(b.AdvanceAdjusted), I(H1).tot, I(H1).bal, I(H2).bal].join(), '1000,0,4485,3485,1035');
            rc(); var r2_ = officeInvMake(tA, { nonce: kH, job: JH, kind: 'hire', date: D });
            EQ('AR-3c retry = same invoices', [r2_.again, r2_.nos.join() === r.nos.join(), E(function () { IM(tA, { job: JH, kind: 'hire', date: D }); })].join(), 'true,true,NOTHING');
            EQ('AR-3d PI not open once invoiced', LI().pis.filter(function (x) { return x.no === PIH; })[0].bal, 0);
            EQ('AR-3e future date / bad kind / bad job', [E(function () { IM(tA, { job: JH, kind: 'hire', date: '2026-11-21' }); }), E(function () { IM(tA, { job: JH, kind: 'stage', date: D }); }), E(function () { IM(tA, { job: 'CAE/J/2026/999', kind: 'hire', date: D }); }), E(function () { IM(tA, { job: JH, kind: 'x', date: D }); })].join(),
              'BADINPUT|date,BADINPUT|kind,BADINPUT|job,BADINPUT|kind');
          });
          // AR-4 vendor rental: billed to the client from the challan lines, own stock / on-hire unchanged
          T(function () {
            var r = IM(tA, { job: JV, kind: 'hire', date: D }), ls = db.rows('InvoiceLines').filter(function (x) { return x.InvNo === r.nos[0]; });
            EQ('AR-4a vendor items billed', [r.nos.length, ls.length, num(ls[0].Qty), num(ls[0].Rate)].join(), '1,1,20,40');
            EQ('AR-4b not on hire as our stock', JSON.stringify(onHire(db, JV)), '{}');
          });
          // AR-5 stages: tick -> reached + invoiced; a reached stage is always in; cancel puts it back
          var M1;
          T(function () {
            var st = LI().jobs.filter(function (j) { return j.no === JM; })[0].stages;
            EQ('AR-5a stages listed', st.map(function (s) { return s.n + ':' + s.pct + ':' + s.amt + ':' + s.st; }).join(), '1:40:8000:Pending,2:30:6000:Pending,3:30:6000:Pending');
            EQ('AR-5b none / unknown', [E(function () { IM(tA, { job: JM, kind: 'stage', date: D, stages: [] }); }), E(function () { IM(tA, { job: JM, kind: 'stage', date: D, stages: [7] }); }), E(function () { IM(tA, { job: JM, kind: 'stage', date: D, stages: [1, 1] }); })].join(), 'NOTHING,BADINPUT|stage 1,BADINPUT|stage 2');
            M1 = IM(tA, { job: JM, kind: 'stage', date: D, stages: [1] }).nos[0];
            var ms = milestoneRows(db, QM);
            EQ('AR-5c stage 1 invoiced', [inv(M1).Kind, ms[0].Status, ms[0].InvNo === M1, ms[1].Status, I(M1).sub].join(), 'Milestone,Invoiced,true,Pending,8000');
            rc(); officeInvCancel(tH, M1, I(M1).ev, 'wrong date');
            EQ('AR-5d cancel -> stage reached again', [inv(M1).Status, inv(M1).CancelReason, milestoneRows(db, QM)[0].Status, milestoneRows(db, QM)[0].InvNo].join(), 'Cancelled,wrong date,Reached,');
            EQ('AR-5e a reached stage must be in', E(function () { IM(tA, { job: JM, kind: 'stage', date: D, stages: [2] }); }), 'BADINPUT|stages (a reached stage is always invoiced)');
            var m2 = IM(tA, { job: JM, kind: 'stage', date: D, stages: [1, 2] }).nos[0];
            EQ('AR-5f two stages in one', [I(m2).sub, milestoneRows(db, QM).map(function (s) { return s.Status; }).join('/')].join(), '14000,Invoiced/Invoiced/Pending');
          });
          // AR-6 from quote (Sale): once
          var S1;
          T(function () {
            S1 = IM(tA, { job: JS, kind: 'quote', date: D }).nos[0];
            EQ('AR-6a sale invoice', [inv(S1).Kind, I(S1).tot, E(function () { IM(tA, { job: JS, kind: 'quote', date: D }); }), E(function () { IM(tA, { job: JS, kind: 'hire', date: D }); }), E(function () { IM(tA, { job: JH, kind: 'quote', date: D }); })].join(), 'Sale,5750,NOTHING,BADINPUT|kind,BADINPUT|kind');
            EQ('AR-6b off the billable list', LI().jobs.some(function (j) { return j.no === JS; }), false);
          });
          // AR-7 send: Draft -> Sent + Mushak-6.3; stale; sent: the no. only
          T(function () {
            var o = I(S1); rc(); var r = officeInvSend(tA, S1, o.ev, 'M63-101');
            EQ('AR-7a sent', [r.st, inv(S1).Mushak63No, E(function () { rc(); officeInvSend(tA, S1, o.ev, 'x'); })].join(), 'Sent,M63-101,STALE');
            rc(); officeInvSend(tA, S1, I(S1).ev, 'M63-102');
            EQ('AR-7b no. changed, still Sent; same again = nothing', [inv(S1).Mushak63No, inv(S1).Status, E(function () { rc(); officeInvSend(tA, S1, I(S1).ev, 'M63-102'); })].join(), 'M63-102,Sent,NOTHING');
          });
          // AR-8 cancel rules: not the latest hire invoice; paid
          T(function () {
            EQ('AR-8a older hire invoice refused', E(function () { rc(); officeInvCancel(tH, H1, I(H1).ev, 'x'); }), 'INVLATER|' + H2);
            EQ('AR-8b reason needed', E(function () { rc(); officeInvCancel(tH, H2, I(H2).ev, ''); }), 'BADINPUT|reason');
            rc(); officeInvCancel(tH, H2, I(H2).ev, 're-bill');
            var again = IM(tA, { job: JH, kind: 'hire', date: D }).nos; H2 = again[0];
            EQ('AR-8c latest cancelled -> billed again', [again.length, oDay_(inv(H2).PeriodFrom)].join(), '1,2026-10-31');
            RS(tA, { cust: C, date: D, method: 'Bank transfer', ref: 'TT-2', amt: 10, alloc: [{ type: 'INV', no: H2, amt: 10 }] });
            EQ('AR-8d paid invoice refused', E(function () { rc(); officeInvCancel(tH, H2, I(H2).ev, 'x'); }), 'INVPAID|10');
          });
          // AR-9 receipt inputs (nothing written when refused); auto oldest first; on account; picked over balance
          T(function () {
            var n0 = db.rows('Payments').length, x = function (o) { return E(function () { RS(tA, Object.assign({ cust: C, date: D, method: 'Bank transfer', amt: 100 }, o)); }); };
            EQ('AR-9a bad inputs', [x({ method: 'Barter' }), x({ method: 'Cheque' }), x({ date: '2026-11-21' }), x({ cust: 'CUST-9999' }), x({ amt: 0 }), x({ vds: -1 }), x({ m66: 'Yes', vds: 5 }), x({ alloc: [{ type: 'INV', no: S1, amt: 101 }] }), x({ alloc: [{ type: 'INV', no: S1, amt: 6000 }], amt: 7000 }), x({ alloc: [{ type: 'BILL', no: 'x', amt: 1 }] }), x({ nonce: 'bad' })].join(),
              'BADINPUT|method,BADINPUT|reference no.,BADINPUT|date,BADINPUT|customer,BADINPUT|amount,BADINPUT|VAT deducted,BADINPUT|Mushak-6.6,OVERPAY|100,OVERPAY|5750,BADINPUT|document 1,BADINPUT|nonce');
            EQ('AR-9b nothing written', db.rows('Payments').length - n0, 0);
            var acc = RS(tA, { cust: C2, date: D, method: 'Bank transfer', amt: 300 }).id;
            EQ('AR-9c on account (no documents)', [payAvailable(db, pay(acc)), LI().custs.filter(function (c) { return c.id === C2; })[0].onacc].join(), '300,300');
            var au = RS(tA, { cust: C, date: D, method: 'Bank transfer', amt: 4000, auto: true }).id, al = db.rows('Allocations').filter(function (a) { return a.PayID === au; });
            EQ('AR-9d auto oldest first', [al.length, al[0].DocNo === H1, num(al[0].Amount), inv(H1).Status, payAvailable(db, pay(au))].join(), '2,true,3485,Paid,0');
          });
          // AR-10 VDS: counts only once Mushak-6.6 is in; then the rest allocated
          T(function () {
            var o = I(S1), v = RS(tA, { cust: C, date: D, method: 'Bank transfer', amt: 5000, vds: 750, alloc: [{ type: 'INV', no: S1, amt: 5000 }] }).id;
            EQ('AR-10a VDS waits for 6.6', [pay(v).Mushak66Received, I(S1).bal, inv(S1).Status, payAvailable(db, pay(v))].join(), 'No,750,Part paid,0');
            rc(); var r = officeRcM66(tA, v);
            EQ('AR-10b 6.6 in -> VDS free', [r.free, pay(v).Mushak66Received, E(function () { rc(); officeRcM66(tA, v); })].join(), '750,Yes,NOTHING');
            rc(); officeRcAlloc(tA, v, [{ type: 'INV', no: S1, amt: 750 }]);
            EQ('AR-10c invoice paid', [inv(S1).Status, I(S1).bal, E(function () { rc(); officeRcAlloc(tA, v, 'auto'); })].join(), 'Paid,0,NOTHING');
            var w = RS(tA, { cust: C2, date: D, method: 'Bank transfer', amt: 100, vds: 15, m66: true }).id;
            EQ('AR-10d 6.6 with the receipt', [pay(w).Mushak66Received, payAvailable(db, pay(w))].join(), 'Yes,115');
          });
          // AR-11 cheque: pending -> cleared (staff); dishonoured (head) reverses
          T(function () {
            var c1 = RS(tA, { cust: C, date: D, method: 'Cheque', ref: 'CHQ-77', bank: 'City Bank', amt: 100, alloc: [{ type: 'INV', no: H2, amt: 100 }] }).id, b0 = I(H2).bal;
            EQ('AR-11a pending', pay(c1).ChequeStatus, 'Pending');
            rc(); officeRcCheque(tA, c1, 'Cleared');
            EQ('AR-11b cleared; twice refused', [pay(c1).ChequeStatus, E(function () { rc(); officeRcCheque(tA, c1, 'Cleared'); }), E(function () { rc(); officeRcCheque(tA, c1, 'Lost'); })].join(), 'Cleared,RCSTATE|Cleared,BADINPUT|status');
            var c2 = RS(tA, { cust: C, date: D, method: 'Pay order', ref: 'PO-5', amt: 200, alloc: [{ type: 'INV', no: H2, amt: 200 }] }).id;
            rc(); officeRcCheque(tH, c2, 'Dishonoured');
            EQ('AR-11c dishonoured reverses', [pay(c2).ChequeStatus, I(H2).bal === b0, payAvailable(db, pay(c2)), E(function () { rc(); officeRcAlloc(tA, c2, 'auto'); })].join(), 'Dishonoured,true,0,RCSTATE|Dishonoured');
            var lc = LI().rcs.filter(function (r) { return r.id === c2; })[0]; EQ('AR-11d list: was paid', JSON.stringify(lc.was) + lc.al.length, '[{"type":"INV","no":"' + H2 + '","amt":200}]0');
          });
          // AR-12 cancel a receipt (head): reversed, reason, no second time
          T(function () {
            var k = RS(tA, { cust: C, date: D, method: 'Bank transfer', amt: 50, alloc: [{ type: 'INV', no: H2, amt: 50 }] }).id, b0 = I(H2).bal;
            EQ('AR-12a reason needed', E(function () { rc(); officeRcCancel(tH, k, ' '); }), 'BADINPUT|reason');
            rc(); officeRcCancel(tH, k, 'typed twice');
            EQ('AR-12b cancelled', [pay(k).ChequeStatus, pay(k).CancelReason, I(H2).bal, E(function () { rc(); officeRcCancel(tH, k, 'x'); })].join(), 'Cancelled,typed twice,' + (b0 + 50) + ',RCSTATE|Cancelled');
          });
          // AR-13 step R: first try failed at the receipt row -> the retry writes it once and allocates once
          T(function () {
            var k = nn(), keep = db.insert, n0 = db.rows('Payments').length, boom = true;
            db.insert = function (t) { if (boom && t === 'Payments') { boom = false; throw new Error('Sheets is down'); } return keep.apply(db, arguments); };
            var x = { nonce: k, cust: C, date: D, method: 'Bank transfer', amt: 20, alloc: [{ type: 'INV', no: H2, amt: 20 }] }, e1; try { e1 = E(function () { rc(); officeRcSave(tA, x); }); } finally { db.insert = keep; }
            rc(); var r = officeRcSave(tA, x); rc(); var r3 = officeRcSave(tA, x);
            EQ('AR-13a retry finishes once', [e1, db.rows('Payments').length - n0, r.id === r3.id, db.rows('Allocations').filter(function (a) { return a.PayID === r.id; }).length].join(), 'Sheets is down,1,true,1');
          });
          // AR-14 an item with no hire rate: the engine's message, nothing billed
          T(function () { var n0 = db.rows('Invoices').length; EQ('AR-14a no hire rate', [E(function () { IM(tA, { job: JR, kind: 'hire', date: D }); }).slice(0, 18), db.rows('Invoices').length - n0].join(), 'BILLERR|' + JR.slice(0, 10) + ',0'); });
          // AR-15 PDFs: money receipt spec; link kept while the record prints the same; a change -> a new PDF
          T(function () {
            var sp = PDF_SPECS.Receipt(db, r0), rows = sp.blocks.filter(function (b) { return b.t === 'grid'; })[0].rows;
            EQ('AR-15a receipt spec', [sp.blocks[0].text, sp.folder, rows[0][1], rows[0][2], sp.docCtl ? sp.docCtl.code : 'none'].join('|'), 'MONEY RECEIPT|Receipts|Proforma (advance) ' + PIH + '|1,000.00|CAE-AC-F05');
            var m0 = made; var u1 = officeRcPdf(tA, r0).url, u2 = officeRcPdf(tA, r0).url;
            EQ('AR-15b made once, linked', [made - m0, pay(r0).PDF === u1, u1 === u2].join(), '1,true,true');
            EQ('AR-15c view login: link only', officeRcPdf(tV, r0).url === u1, true);
            rc(); officeRcCancel(tH, r0, 'test'); var u3 = officeRcPdf(tA, r0).url;
            EQ('AR-15d changed -> new PDF', [made - m0, u3 !== u1, PDF_SPECS.Receipt(db, r0).blocks[0].sub].join(), '2,true,CANCELLED');
            var iu = officeInvPdf(tA, S1).url; EQ('AR-15e invoice PDF + cancelled refused', [inv(S1).PDF === iu, E(function () { officeInvPdf(tA, M1); })].join(), 'true,INVSTATE|Cancelled');
            EQ('AR-15f no PDF yet, view login', E(function () { officeInvPdf(tV, H2); }), 'NOPDF');
          });
          // AR-16 list: totals per customer, billable jobs, invoice view
          T(function () {
            var l = LI(), cu = l.custs.filter(function (c) { return c.id === C; })[0], g = officeInvGet(tV, H1);
            EQ('AR-16a owed = open invoice balances', cu.owed, l.invs.filter(function (i) { return i.cust === C; }).reduce(function (s, i) { return Math.round((s + i.bal) * 100) / 100; }, 0));
            EQ('AR-16b invoice view', [g.lines.length, g.lines[1].qty, g.al.length, g.inv.due, l.methods.join('/')].join(), '2,10,1,2026-10-11,Bank transfer/Cheque/Pay order/Cash');
            EQ('AR-16c register row for the receipt form', !!find(db.rows(ODOC_REG_), 'Code', 'CAE-AC-F05') || !db.hasTab(ODOC_REG_), true);
          });
        } catch (e) { eq('AR block crash after ' + (LAST || 'start').slice(0, 8), String(e && e.message || e).slice(0, 200), 'no crash'); } })();
