        // ---- Batch 18 (30 Nov, harness only): B18-1 access + web list, B18-2 sales books (VAT / no VAT, Mushak-6.3, credit note), B18-3 purchases + expenses
        //      + money in / out split, B18-4 month summary (output − input − VDS) and what is left out, B18-5 VAT / No VAT filter on receivables + job P/L, B18-6 PDF
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b18a@t.com', 'b18v@t.com', 'b18s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tA = add(em[0], { AC: 2 }), tV = add(em[1], { AC: 1 }), tS = add(em[2], { SC: 3, PR: 3 }), N = 0, nn = function () { return 'beighteennonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C = 'CUST-1801', V1 = 'SUP-1801', V2 = 'SUP-1802', D = '2025-06-10', MON = '2025-06', X = { CustID: C, SiteID: 'SITE-1801' };
          db.insert('Customers', { CustID: C, Name: 'B18 Client Ltd', Status: 'Active' }); db.insert('Sites', { SiteID: 'SITE-1801', CustID: C, Project: 'B18 site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-1801'));
          db.insert('Suppliers', [{ SupID: V1, Name: 'B18 VAT Supplier', Status: 'Active' }, { SupID: V2, Name: 'B18 Cash Supplier', Status: 'Active' }]);
          testQuote_(db, 'CAE/Q/2026/1801', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], X); testQuote_(db, 'CAE/Q/2026/1802', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 2, '', 300]], Object.assign({ VATPct: 0 }, X));
          var JV = quoteToJob(db, 'CAE/Q/2026/1801'), JN = quoteToJob(db, 'CAE/Q/2026/1802');
          rc(); var IV = officeInvMake(tA, { nonce: nn(), job: JV, kind: 'quote', date: D }).nos[0]; rc(); var IN = officeInvMake(tA, { nonce: nn(), job: JN, kind: 'quote', date: D }).nos[0];
          db.update('Invoices', find(db.rows('Invoices'), 'InvNo', IV), { Mushak63No: 'M63-0042' });
          ['Kind', 'Amount', 'VATPct', 'Status', 'Reason', 'InvNo'].forEach(function (c) { db.ensureColumn('Notes', c); });
          db.insert('Notes', [{ NoteNo: 'CAE/CN/2026/1801', Kind: 'CN', NoteDate: oDayCell_(D), InvNo: IV, CustID: C, JobNo: JV, Amount: 100, VATPct: 0.15, Status: 'Sent', Reason: 'Rate' },
            { NoteNo: 'CAE/DN/2026/1802', Kind: 'DN', NoteDate: oDayCell_(D), CustID: C, JobNo: JN, Amount: 50, VATPct: 0, Status: 'Cancelled', Reason: 'x' }]);
          rc(); var R1 = officeRcSave(tA, { nonce: nn(), cust: C, date: D, method: 'Bank transfer', ref: 'B18-1', amt: 1000, vds: 35, m66: true, alloc: [{ type: 'INV', no: IV, amt: 1000 }] }).id;
          rc(); var R2 = officeRcSave(tA, { nonce: nn(), cust: C, date: D, method: 'Cash', amt: 700, alloc: [{ type: 'INV', no: IN, amt: 600 }] }).id; // 100 on account
          rc(); var R3 = officeRcSave(tA, { nonce: nn(), cust: C, date: D, method: 'Bank transfer', ref: 'B18-3', amt: 200, vds: 30 }).id; // no 6.6 yet, not allocated
          rc(); var B1 = officeBillSave(tA, { nonce: nn(), sup: V1, date: D, amt: 400, vat: 60, inv: 'SV-9', job: JV }).id;
          rc(); var B2 = officeBillSave(tA, { nonce: nn(), sup: V2, date: D, amt: 250, job: JN }).id;
          rc(); var B3 = officeBillSave(tA, { nonce: nn(), sup: V2, date: D, amt: 999, vat: 99 }).id; db.update('Bills', find(db.rows('Bills'), 'BillID', B3), { Status: 'Cancelled' });
          rc(); var E1 = officeExpSave(tA, { nonce: nn(), date: D, cat: 'Transport', payee: 'B18 truck', amt: 230, vat: 30, method: 'Bank transfer', ref: 'T1', job: JV }).id;
          rc(); var E2 = officeExpSave(tA, { nonce: nn(), date: D, cat: 'Office', payee: 'B18 tea', amt: 80, vat: 0, method: 'Cash', job: JN }).id;
          rc(); var P1 = officePaySave(tA, { nonce: nn(), sup: V1, date: D, method: 'Bank transfer', ref: 'PV-B18', amt: 300, mode: 'bills', alloc: [{ no: B1, amt: 300 }] }).id;
          var VL = function (m, t) { rc(); return officeVatList(t || tV, m); }, L = VL(MON), one = function (a, no) { return a.filter(function (x) { return x.no === no; })[0] || {}; };
          // B18-1
          EQ('B18-1 AC View sees the books (month given / this month by default), SC + PR refused (list, PDF), bad month refused, the 2 calls are on the web list and gate first',
            [L.month, VL('').month === L.today.slice(0, 7), E(function () { VL(MON, tS); }), E(function () { rc(); officeVatPdf(tS, MON); }), E(function () { VL('2025-13'); }), E(function () { VL(7); }),
              ['officeVatList', 'officeVatPdf'].filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all'].join('|'),
            MON + '|true|NOACCESS|NOACCESS|BADINPUT|month|BADINPUT|month|all');
          // B18-2 sales
          var sv = one(L.sales, IV), sn = one(L.sales, IN), cn = one(L.sales, 'CAE/CN/2026/1801');
          EQ('B18-2 sales: VAT invoice 1,000 + VAT 150 (Mushak-6.3 no.), no-VAT invoice 600 + 0, credit note on the VAT invoice −100 / −15 (tagged VAT); cancelled debit note left out',
            [sv.tag, sv.ex, sv.vat, sv.tot, sv.m63, sn.tag, sn.ex, sn.vat, cn.tag, cn.k, cn.ex, cn.vat, cn.m63, !!one(L.sales, 'CAE/DN/2026/1802').no].join('|'), 'VAT|1000|150|1150|M63-0042|NOVAT|600|0|VAT|CN|-100|-15|' + IV + '|false');
          // B18-3 purchases + money
          var b1 = one(L.buys, B1), b2 = one(L.buys, B2), e1 = one(L.buys, E1), e2 = one(L.buys, E2), r1 = one(L.rcpts, R1), r2 = one(L.rcpts, R2), r3 = one(L.rcpts, R3), p1 = one(L.pays, P1);
          EQ('B18-3 bill with VAT 400 + 60 / without 250, expenses 200 + 30 / 80 (tagged by input VAT), cancelled bill left out; receipts split: R1 all VAT (VDS 35 with 6.6), R2 600 no-VAT + 100 not allocated, R3 not allocated (VDS 30 waiting); supplier payment = VAT part 300',
            [b1.tag, b1.ex, b1.vat, b1.ref, b2.tag, b2.ex, e1.tag, e1.ex, e1.vat, e2.tag, e2.ex, !!one(L.buys, B3).no, r1.tag, r1.vat, r1.nov, r1.un, r1.vds, r1.m66, r2.tag, r2.nov, r2.un, r3.tag, r3.un, r3.m66, p1.tag, p1.vat, p1.nov].join('|'),
            'VAT|400|60|SV-9|NOVAT|250|VAT|200|30|NOVAT|80|false|VAT|1000|0|35|35|true|NOVAT|600|100||230|false|VAT|300|0');
          // B18-4 summary
          var U = L.sum, oth = VL('2025-07').sales.length;
          EQ('B18-4 summary: sales with VAT 900 / output VAT 135, without 600; purchases with VAT 600 / input VAT 90, without 330; VDS credit 35 (30 waiting for 6.6) -> net 135 − 90 − 35 = 10; another month is empty; invoices with no Mushak-6.3 no. counted',
            [U.sv, U.so, U.sn, U.pv, U.pi, U.pn, U.vds, U.vdsWait, U.net, U.rv, U.rn, U.ru, oth, U.m63].join('|'), '900|135|600|600|90|330|35|30|10|1000|600|365|0|0');
          // B18-5 filter on receivables + job P/L
          var RA = function (vf) { rc(); return officeRecvList(tV, vf); }, cu = function (r) { return r.custs.filter(function (c) { return c.id === C; })[0] || { open: 0, onacc: 0, net: 0 }; }, jb = function (r, j) { return r.jobs.filter(function (x) { return x.no === j; })[0] || {}; };
          var A0 = RA(''), AV = RA('VAT'), AN = RA('NOVAT');
          EQ('B18-5 receivables: VAT only = the VAT invoice (1,150 − 115 credited − 1,000 paid = 35), no-VAT only = the no-VAT invoice (0 left) + 100 on account from a no-VAT receipt; held under VAT = R1 35 (its VDS with 6.6); all = 335 (R3 not allocated); job P/L: VAT job income 900 / costs 600 under VAT and 0 under No VAT; bad filter refused (list, job, PDF)',
            [cu(AV).open, cu(AN).open, cu(AN).onacc, cu(AV).onacc, cu(A0).onacc, AV.vf, jb(AV, JV).inc, jb(AV, JV).cost, jb(AN, JV).inc, jb(AN, JN).inc, jb(AN, JN).cost, jb(A0, JN).cost,
              (rc(), officeJobPl(tV, JV, 'NOVAT')).invs.length, (rc(), officeJobPl(tV, JV, 'VAT')).exps.length, E(function () { RA('BOTH'); }), E(function () { rc(); officeJobPl(tV, JV, 'x'); }), E(function () { rc(); officeRecvPdf(tV, 'x'); })].join('|'),
            '35|0|100|35|335|VAT|900|600|0|600|330|330|0|1|BADINPUT|filter|BADINPUT|filter|BADINPUT|filter');
          // B18-6 PDF
          var kO = OB18_OPT_; OB18_OPT_ = { month: MON }; var sp = PDF_SPECS.Vat(db, ''); OB18_OPT_ = kO;
          var g = sp.blocks.filter(function (x) { return x.t === 'grid'; }), net = g[0].rows[5];
          var kR = OB11_OPT_; OB11_OPT_ = { day: L.today, vf: 'NOVAT' }; var sr = PDF_SPECS.Recv(db, ''); OB11_OPT_ = kR;
          EQ('B18-6 VAT books PDF: title, summary (net row 10), sales with VAT grid (2 rows + total, Mushak-6.3 no.), record no. VAT-<month>, folder VAT books, no sign block of ours; officeVatPdf makes it; receivables PDF says "without VAT only"',
            [sp.blocks[0].text, net[2], g[1].rows.length, g[1].rows.filter(function (r) { return r[1] === 'Invoice ' + IV; })[0][3], g[1].rows[0][3], sp.docNo, sp.folder, sp.blocks[sp.blocks.length - 1].text, !!(rc(), officeVatPdf(tV, MON)).url, /without VAT only/.test(sr.blocks[0].sub), sr.file].join('|'),
            'VAT BOOKS — JUNE 2025|10.00|3|M63-0042|on ' + IV + '|VAT-' + MON + '|VAT books|Computer-generated document — no signature required.|true|true|CAE Receivables ' + L.today + ' no VAT');
        } catch (e) { eq('B18 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
