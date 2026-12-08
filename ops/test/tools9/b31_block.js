        // ---- Batch 31 (8 Dec, harness only): invoice without a delivery — B31-1 PI -> advance invoice, B31-2 whole quote of a rental job less the advance, B31-3 part-paid PI, B31-4 hire / quote exclude each other
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b31a@t.com', 'b31h@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tA = add(em[0], { AC: 2 }), tH = add(em[1], { AC: 3 }), N = 0, nn = function () { return 'bthirtyonce' + (100000000000 + (++N)); };
          var R2 = function (n) { return Math.round(n * 100) / 100; }, E = function (f) { return String(err(f)).split('|').slice(0, 2).join('|'); };
          var IM = function (t, x) { rc(); return officeInvMake(t, Object.assign({ nonce: nn() }, x)); }, RS = function (t, x) { rc(); return officeRcSave(t, Object.assign({ nonce: nn() }, x)); }, LI = function () { return officeArList(tA); };
          var inv = function (n) { return find(db.rows('Invoices'), 'InvNo', n); }, JI = function (n) { return LI().jobs.filter(function (j) { return j.no === n; })[0]; }, II = function (n) { return LI().invs.filter(function (i) { return i.no === n; })[0]; };
          var C = 'CUST-0981', QA = 'CAE/Q/2026/981', QB = 'CAE/Q/2026/982', QC = 'CAE/Q/2026/983', D = '2026-11-18';
          db.insert('Customers', [{ CustID: C, Name: 'B31 Client', PaymentDays: 10, Status: 'Active' }]);
          db.insert('Sites', { SiteID: 'SITE-0981', CustID: C, Project: 'B31 site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0981'));
          var X = { CustID: C, SiteID: 'SITE-0981' };
          testQuote_(db, QA, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 2, 90]], X);
          testQuote_(db, QB, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 2, 90]], X);
          testQuote_(db, QC, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 2, 1, 90]], X);
          var JA = quoteToJob(db, QA), JB = quoteToJob(db, QB), JC = quoteToJob(db, QC), TA = quoteTotals(db, QA).total, TB = quoteTotals(db, QB).total;
          var PA = quoteToPI(db, QA, { amount: R2(TA / 2), date: new Date(2026, 9, 1) }), PB = quoteToPI(db, QB, { amount: R2(TB / 2), date: new Date(2026, 9, 1) });
          var top = Math.max(0, -stockAt(db, 'RL-STD-20', LOC.YARD)) + 5; postOpeningStock(db, [{ ItemCode: 'RL-STD-20', Qty: top }], new Date(2026, 8, 1));
          // B31-1 a rental job with no delivery is listed with its PI and its quote; the PI becomes an advance invoice, once
          var a1;
          (function () {
            var j = JI(JA);
            EQ('B31-1a no delivery: job listed, no hire, whole quote + its PI offered', [!!j, j && j.hire, j && j.quoteInv, j && j.pis.map(function (p) { return p.no + ':' + p.amt; }).join()].join('|'), 'true|false|true|' + PA + ':' + R2(TA / 2));
            a1 = IM(tA, { job: JA, kind: 'advance', pi: PA, date: D }); var i = II(a1.nos[0]);
            EQ('B31-1b advance invoice = the PI amount, kind Advance, nothing set off yet, unpaid', [a1.nos.length, i.kind, i.tot, i.adv, i.bal].join('|'), '1|Advance|' + R2(TA / 2) + '|0|' + R2(TA / 2));
            EQ('B31-1c PI no longer offered; again = refused; a wrong PI = BADINPUT', [JI(JA).pis.length, E(function () { IM(tA, { job: JA, kind: 'advance', pi: PA, date: D }); }), E(function () { IM(tA, { job: JA, kind: 'advance', pi: 'CAE/PI/2026/9999', date: D }); }), E(function () { IM(tA, { job: JA, kind: 'advance', pi: PB, date: D }); })].join('|'), '0|NOTHING|BADINPUT|pi|BADINPUT|pi');
          })();
          // B31-2 the balance: whole quote of the same job, advance invoice set off; both together = the quote
          (function () {
            var q = IM(tA, { job: JA, kind: 'quote', date: D }), i = II(q.nos[0]), ad = II(a1.nos[0]);
            EQ('B31-2a whole quote (rental job, no delivery) = Service invoice, advance invoice set off', [i.kind, i.tot, i.adv, i.amt].join('|'), 'Service|' + TA + '|' + R2(TA / 2) + '|' + R2(TA - TA / 2));
            EQ('B31-2b receivable of the two invoices = the quote total, never more', String(R2(ad.bal + i.bal)), String(TA));
            EQ('B31-2c job leaves the list; hire refused now; a second whole quote refused', [!!JI(JA), E(function () { IM(tA, { job: JA, kind: 'hire', date: D }); }), E(function () { IM(tA, { job: JA, kind: 'quote', date: D }); })].join('|'), 'false|BADINPUT|kind|NOTHING');
            EQ('B31-2d the advance invoice can\'t be cancelled while a later invoice sets it off; after that one is cancelled it can', [E(function () { rc(); officeInvCancel(tH, ad.no, ad.ev, 'x'); }), (function () { rc(); officeInvCancel(tH, i.no, i.ev, 'x'); rc(); return officeInvCancel(tH, ad.no, II(ad.no).ev, 'x').no === ad.no; })()].join('|'), 'INVADV|' + i.no + '|true');
          })();
          // B31-3 a part-paid PI: the advance invoice takes the paid part as set off, the balance invoice sets off the whole advance
          (function () {
            var half = R2(TB / 2), paid = R2(half / 2);
            RS(tA, { cust: C, date: '2026-10-02', method: 'Bank transfer', ref: 'TT-31', amt: paid, alloc: [{ type: 'PI', no: PB, amt: paid }] });
            var b1 = IM(tA, { job: JB, kind: 'advance', pi: PB, date: D }), ai = II(b1.nos[0]);
            EQ('B31-3a part-paid PI -> advance invoice owes only the rest', [ai.tot, ai.adv, ai.bal].join('|'), [half, paid, R2(half - paid)].join('|'));
            var q = IM(tA, { job: JB, kind: 'quote', date: D }), qi = II(q.nos[0]);
            EQ('B31-3b balance invoice sets off the whole advance; total receivable = quote total less what was paid', [qi.adv, R2(II(ai.no).bal + qi.bal)].join('|'), [half, R2(TB - paid)].join('|'));
          })();
          // B31-4 hire job already billed by the hire engine cannot also be billed as a whole quote
          (function () {
            postChallan(db, createChallan(db, { jobNo: JC, date: '01-Nov-2026', lines: [{ itemCode: 'RL-STD-20', qty: 2 }] }));
            var j = JI(JC), h = IM(tA, { job: JC, kind: 'hire', date: D });
            EQ('B31-4a with a posted delivery both are offered; after a hire invoice the whole quote is refused and not offered', [j.hire, j.quoteInv, h.nos.length > 0, E(function () { IM(tA, { job: JC, kind: 'quote', date: D }); }), JI(JC) ? JI(JC).quoteInv : 'gone'].join('|'), 'true|true|true|BADINPUT|kind|false');
          })();
        } catch (e) { eq('B31 crash after ' + (LAST || 'start').slice(0, 8), String(e && e.message || e).slice(0, 200), 'no crash'); } })();
