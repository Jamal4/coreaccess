        // ---- Batch 11 (29 Nov, harness only): B11-1 access + web list, B11-2 ageing buckets + held money + net, B11-3 job P/L (vendor rent, notes, expenses,
        //      cancelled left out, vendor rent not billed), B11-4 job drill-down, B11-5 receivables PDF
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b11a@t.com', 'b11v@t.com', 'b11s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tA = add(em[0], { AC: 2 }), tV = add(em[1], { AC: 1 }), tS = add(em[2], { SC: 2, PR: 3 }), N = 0, nn = function () { return 'belevnonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C1 = 'CUST-1101', C2 = 'CUST-1102', D = '2026-11-18', X = { CustID: C1, SiteID: 'SITE-1101' };
          db.insert('Customers', [{ CustID: C1, Name: 'B11 Alpha Ltd', PaymentDays: 10, Status: 'Active' }, { CustID: C2, Name: 'B11 Beta Co', Status: 'Active' }]);
          db.insert('Sites', { SiteID: 'SITE-1101', CustID: C1, Project: 'B11 site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-1101'));
          var Q = ['CAE/Q/2026/1101', 'CAE/Q/2026/1102', 'CAE/Q/2026/1103', 'CAE/Q/2026/1104'], J = Q.map(function (q) { testQuote_(db, q, 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], X); return quoteToJob(db, q); });
          var INV = J.map(function (j) { rc(); return officeInvMake(tA, { nonce: nn(), job: j, kind: 'quote', date: D }).nos[0]; });
          var today = (rc(), officeRecvList(tA)).today, t0 = oQDn_(today), setDue = function (n, k) { db.update('Invoices', find(db.rows('Invoices'), 'InvNo', n), { DueDate: oDayCell_(oQDay_(t0 + k)) }); };
          setDue(INV[0], -100); setDue(INV[1], -45); setDue(INV[2], -5); setDue(INV[3], 10);
          rc(); officeRcSave(tA, { nonce: nn(), cust: C1, date: D, method: 'Bank transfer', ref: 'B11-1', amt: 150, alloc: [{ type: 'INV', no: INV[2], amt: 150 }] });
          rc(); officeRcSave(tA, { nonce: nn(), cust: C1, date: D, method: 'Bank transfer', ref: 'B11-2', amt: 300 }); // on account
          ['Kind', 'Amount', 'VATPct', 'Status', 'Reason'].forEach(function (c) { db.ensureColumn('Notes', c); });
          db.insert('Notes', [{ NoteNo: 'CAE/DN/2026/1101', Kind: 'DN', NoteDate: oDayCell_(oQDay_(t0 - 40)), CustID: C1, JobNo: J[0], Amount: 200, VATPct: 0.15, Status: 'Sent', Reason: 'Damage' },
            { NoteNo: 'CAE/CN/2026/1101', Kind: 'CN', NoteDate: oDayCell_(oQDay_(t0 - 2)), CustID: C1, JobNo: J[0], Amount: 100, VATPct: 0.15, Status: 'Sent', Reason: 'Rate' },
            { NoteNo: 'CAE/DN/2026/1102', Kind: 'DN', NoteDate: oDayCell_(oQDay_(t0 - 2)), CustID: C1, JobNo: J[0], Amount: 999, VATPct: 0, Status: 'Cancelled' }]);
          testQuote_(db, 'CAE/Q/2026/1105', 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 1, 1, 90]], { CustID: C2, SiteID: 'SITE-1101' });
          var PI = quoteToPI(db, 'CAE/Q/2026/1105', { amount: 500, date: new Date(2026, 10, 1) });
          rc(); officeRcSave(tA, { nonce: nn(), cust: C2, date: D, method: 'Bank transfer', ref: 'B11-3', amt: 500, alloc: [{ type: 'PI', no: PI, amt: 500 }] });
          // B11-1 access + web list
          EQ('B11-1 AC View sees both lists; SC / PR login refused (list, job, PDF); the 3 calls + the 15 calls the page made outside the web list are on it now and gate first',
            [!!officeRecvList(tV).custs, E(function () { officeRecvList(tS); }), E(function () { officeJobPl(tS, J[0]); }), E(function () { officeRecvPdf(tS); }),
              ['officeRecvList', 'officeJobPl', 'officeRecvPdf', 'officeItemThumbs', 'officeItemPicPut', 'officeQuotePicPut', 'officePoList', 'officePoSave', 'officePoSend', 'officePoCancel', 'officePoReceive', 'officePoPdf',
                'officeRfqSave', 'officeRfqPrices', 'officeRfqAward', 'officeRfqCancel', 'officeRfqEmail', 'officeRfqPdf'].filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all'].join('|'),
            'true|NOACCESS|NOACCESS|NOACCESS|all');
          // B11-2 ageing
          var R = (rc(), officeRecvList(tA)), a = R.custs.filter(function (c) { return c.id === C1; })[0], b = R.custs.filter(function (c) { return c.id === C2; })[0];
          EQ('B11-2 Alpha: 4 invoices of Tk 1,150 aged 100 / 45 / 5 (Tk 150 paid) / not due + debit note Tk 230 due note date + 10 days (30 late; cancelled DN left out) -> 90+ 1,150 · 31-60 1,150 · 1-30 1,230 · not due 1,150; open 4,680, on account 300, net 4,380; docs oldest first',
            [a.b91, a.b60, a.b90, a.b30, a.nd, a.open, a.onacc, a.adv, a.net, a.docs.length, a.docs[0].no === INV[0] && a.docs[0].days, a.docs.map(function (d) { return d.type === 'Debit note' ? d.days : ''; }).join('')].join('|'),
            '1150|1150|0|1230|1150|4680|300|0|4380|5|100|30');
          EQ('B11-2b Beta: nothing open, advance Tk 500 paid on a PI not invoiced -> net -500 (listed); totals add up; sorted by net owed',
            [b && b.open, b && b.adv, b && b.net, R.tot.open, R.tot.net, R.custs.every(function (c, i) { return !i || R.custs[i - 1].net >= c.net; })].join('|'), '0|500|-500|' + R.tot.open + '|' + (Math.round((R.tot.open - R.tot.onacc - R.tot.adv) * 100) / 100) + '|true');
          // B11-3 job P/L
          db.insert('Suppliers', [{ SupID: 'SUP-1101', Name: 'B11 Vendor Rent', Status: 'Active' }, { SupID: 'SUP-1102', Name: 'B11 Transport', Status: 'Active' }, { SupID: 'SUP-1103', Name: 'B11 Vendor Two', Status: 'Active' }]);
          ['MatSource', 'SupID', 'SupplierRef'].forEach(function (c) { db.ensureColumn('Challans', c); });
          db.insert('Challans', [{ ChallanNo: 'CAE/DC/2026/1101', Kind: 'Delivery', ChallanDate: oDayCell_(D), JobNo: J[0], Status: 'Posted', MatSource: 'Vendor', SupID: 'SUP-1101' },
            { ChallanNo: 'CAE/DC/2026/1102', Kind: 'Delivery', ChallanDate: oDayCell_(D), JobNo: J[1], Status: 'Posted', MatSource: 'Vendor', SupID: 'SUP-1103' },
            { ChallanNo: 'CAE/DC/2026/1103', Kind: 'Delivery', ChallanDate: oDayCell_(D), JobNo: J[1], Status: 'Draft', MatSource: 'Vendor', SupID: 'SUP-1102' }]);
          db.insert('Bills', [{ BillID: 'BILL-01101', SupID: 'SUP-1101', BillDate: oDayCell_(D), JobNo: J[0], Amount: 400, VAT: 60, Status: 'Unpaid' }, { BillID: 'BILL-01102', SupID: 'SUP-1102', BillDate: oDayCell_(D), JobNo: J[0], Amount: 100, VAT: 0, Status: 'Unpaid' },
            { BillID: 'BILL-01103', SupID: 'SUP-1102', BillDate: oDayCell_(D), JobNo: J[0], Amount: 999, VAT: 0, Status: 'Cancelled' }]);
          db.insert('Expenses', [{ ExpID: 'EXP-01101', ExpDate: oDayCell_(D), Category: 'Labour', JobNo: J[0], Payee: 'Crew', Amount: 50 }, { ExpID: 'EXP-01102', ExpDate: oDayCell_(D), Category: 'Office', JobNo: '', Payee: 'x', Amount: 70 }]);
          var R3 = (rc(), officeRecvList(tA)), j0 = R3.jobs.filter(function (j) { return j.no === J[0]; })[0], j1 = R3.jobs.filter(function (j) { return j.no === J[1]; })[0];
          EQ('B11-3 job P/L excl. VAT: invoice 1,000 + DN 200 - CN 100 = 1,100; bills 400 (vendor rent, its vendor has a rental challan on the job) + 100 = 500 (cancelled out); expense 50 -> P/L 550 = 50 %; no vendor rent pending',
            [j0.inv, j0.dn, j0.cn, j0.inc, j0.bills, j0.vrent, j0.exp, j0.cost, j0.pl, j0.pct, j0.pend.length, j0.name].join('|'), '1000|200|100|1100|500|400|50|550|550|50|0|B11 Alpha Ltd');
          EQ('B11-3b job with a posted vendor-rental challan and no bill from that vendor: "vendor rent not billed yet" (a draft challan does not count); totals',
            [j1.pl, j1.pend.join(), R3.jtot.pend >= 1, Math.round(R3.jobs.reduce(function (s, j) { return s + j.pl; }, 0) * 100) / 100 === R3.jtot.pl].join('|'), '1000|B11 Vendor Two|true|true');
          // B11-4 drill-down
          var V4 = (rc(), officeJobPl(tV, J[0]));
          EQ('B11-4 job drill-down: 1 invoice (1,000 ex VAT), 2 notes, 2 bills (vendor rent flagged), 1 expense, vendor rental challans listed; unknown job NOTFOUND, bad input refused',
            [V4.job.pl, V4.invs.length, V4.invs[0].ex, V4.notes.length, V4.bills.length, V4.bills.filter(function (x) { return x.vrent; }).map(function (x) { return x.supName; }).join(), V4.exps.length, V4.vch.length && V4.vch[0].ch[0].no,
              E(function () { officeJobPl(tA, 'CAE/J/2026/999'); }), E(function () { officeJobPl(tA, { x: 1 }); })].join('|'),
            '550|1|1000|2|2|B11 Vendor Rent|1|CAE/DC/2026/1101|NOTFOUND|BADINPUT|job');
          // B11-5 PDF
          var kO = OB11_OPT_; OB11_OPT_ = { day: today }; var sp = PDF_SPECS.Recv(db, ''); OB11_OPT_ = kO;
          var g = sp.blocks.filter(function (x) { return x.t === 'grid'; }), last = g[0].rows[g[0].rows.length - 1], ar = g[0].rows.filter(function (r) { return r[1] === 'B11 Alpha Ltd'; })[0];
          EQ('B11-5 receivables PDF: title, by-customer grid (Alpha row: 90+ 1,150 · net 4,380; total row last), open documents grid, no sign block of ours, record no. AR-<day>; officeRecvPdf makes it',
            [sp.blocks[0].text, ar && ar[6], ar && ar[9], last[1], g[1].rows.length >= 5, sp.blocks[sp.blocks.length - 1].text, sp.docNo === 'AR-' + today, sp.folder, !!(rc(), officeRecvPdf(tV)).url].join('|'),
            'RECEIVABLES — WHO OWES US|1,150|4,380|Total|true|Computer-generated document — no signature required.|true|Receivables|true');
        } catch (e) { eq('B11 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
