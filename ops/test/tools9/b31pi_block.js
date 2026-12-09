        // ---- B31 (9 Dec, harness only): Correct PI / Revise PI / Correct contract. B31-1 access, B31-2 correct (Draft), B31-3 part paid -> overpaid -> back,
        // B31-4 refusals, B31-5 party / quote, B31-6 Revise (allocations move, old replaced, advance %), B31-7 a half-done revise finishes once, B31-8 contract correct, B31-9 PDF + list
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b31h@t.com', 'b31a@t.com', 'b31d@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tH = add(em[0], { AC: 3, SC: 2 }), tA = add(em[1], { AC: 2, SC: 2 }), tD = add(em[2], oDir_());
          var E = function (f) { return String(err(f)).split('|').slice(0, 2).join('|'); }, N = 0, nn = function () { return 'b31nonce' + (100000000000 + (++N)); };
          var RS = function (t, x) { rc(); return officeRcSave(t, Object.assign({ nonce: nn() }, x)); }, PI = function (n) { return find(db.rows('Proformas'), 'PINo', n); }, LP = function (n) { return officeArList(tH).pis.filter(function (p) { return p.no === n; })[0]; };
          var COR = function (t, no, d, why) { rc(); return officePiCorrect(t, no, PI(no).Status === undefined ? 0 : oB31Ev_(PI(no)), d, why === undefined ? 'wrong amount typed' : why); };
          var REV = function (t, no, d, why) { rc(); return officePiRevise(t, no, oB31Ev_(PI(no)), d, why === undefined ? 'cash received differs' : why); };
          var C = 'CUST-0991', C2 = 'CUST-0992', Q1 = 'CAE/Q/2026/991', Q2 = 'CAE/Q/2026/992', Q3 = 'CAE/Q/2026/993';
          db.insert('Customers', [{ CustID: C, Name: 'B31 Client', PaymentDays: 10, Status: 'Active' }, { CustID: C2, Name: 'B31 Two', Status: 'Active' }]);
          db.insert('Sites', { SiteID: 'SITE-0991', CustID: C, Project: 'B31pi site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0991'));
          var X = { CustID: C, SiteID: 'SITE-0991' };
          testQuote_(db, Q1, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 1000]], X); testQuote_(db, Q2, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 5, 1, 1000]], X); testQuote_(db, Q3, 'Rental', [['RL-STD-20', 'x', 'pc', 1, 1, 1000]], X);
          var J1 = quoteToJob(db, Q1); db.update('Jobs', must(db, 'Jobs', 'JobNo', J1), { OrderKind: 'WO', ClientWONo: 'WO-991' }); var V1 = quoteTotals(db, Q1).total;
          var P1 = quoteToPI(db, Q1, { amount: 1000, date: new Date(2026, 10, 10) }), logL = function (a, ref) { return db.rows('Log').filter(function (r) { return r.Action === a && String(r.Ref) === ref; }).map(function (r) { return String(r.Details); }); };
          T = function (f) { var n = LAST; try { f(); } catch (e) { eq('B31 crash after ' + (n || 'start').slice(0, 6), String(e && e.message || e).slice(0, 200), 'no crash'); } };
          T(function () {
            EQ('B31-1 access: AC staff (not head) cannot correct / revise / correct a contract; head + Director can', [E(function () { COR(tA, P1, { amt: 900 }); }), E(function () { REV(tA, P1, { amt: 900 }); }), E(function () { rc(); officeContractCorrect(tA, { job: J1 }); }), PI(P1).Amount].join(), 'NOACCESS,NOACCESS,NOACCESS,1000');
            // B31-2 Draft PI: amount, date, description, terms in one go; a revision count; before -> after in the Log; not sent = no flag
            var m0 = made, c1 = COR(tH, P1, { amt: 800, date: '2026-11-12', desc: 'Advance, cash', terms: 'On order' }, 'cash deal agreed 800');
            EQ('B31-2 Draft PI corrected: row, Rev 1, no flag, balance follows, PDF made once, Log before -> after + reason', [PI(P1).Amount, oDay_(PI(P1).PIDate), PI(P1).Description, PI(P1).DueTerms, PI(P1).Rev, blank(PI(P1).AfterSent), LP(P1).bal, c1.after, c1.rev, made - m0, !!c1.url,
              logL('Correct PI', P1).length, /Amount: 1000 → 800/.test(logL('Correct PI', P1)[0]) && /cash deal agreed 800/.test(logL('Correct PI', P1)[0])].join('|'), '800|2026-11-12|Advance, cash|On order|1|true|800|false|1|1|true|1|true');
            EQ('B31-2b the same values again = nothing to do; stale ev, no reason, bad numbers refused', [E(function () { COR(tH, P1, { amt: 800 }); }), E(function () { rc(); officePiCorrect(tH, P1, 1, { amt: 700 }, 'x y z'); }), E(function () { COR(tH, P1, { amt: 700 }, ''); }), E(function () { COR(tH, P1, { amt: 0 }); }), E(function () { COR(tH, P1, { amt: V1 + 1 }); }), E(function () { COR(tH, P1, { date: 'x' }); }), PI(P1).Amount].join(), 'NOTHING,STALE,BADINPUT|reason,BADINPUT|amount,BADINPUT|amount above the contract value,BADINPUT|PI date,800');
            // B31-3 money on it: Part paid -> cut below the money = Overpaid (no block, allocation + receipt stay) -> raised again = Part paid
            var r1 = RS(tA, { cust: C, date: '2026-11-13', method: 'Cash', amt: 600, alloc: [{ type: 'PI', no: P1, amt: 600 }] }).id, a0 = JSON.stringify(db.rows('Allocations').filter(function (a) { return a.PayID === r1; })), p0 = JSON.stringify(find(db.rows('Payments'), 'PayID', r1));
            var s1 = PI(P1).Status, c3 = COR(tH, P1, { amt: 500 });
            EQ('B31-3 below the money received: Paid + overpaid 100, never blocked; allocation and receipt untouched; flagged corrected after sending (money received)', [s1, PI(P1).Status, c3.over, c3.after, LP(P1).over, LP(P1).bal, LP(P1).after, JSON.stringify(db.rows('Allocations').filter(function (a) { return a.PayID === r1; })) === a0, JSON.stringify(find(db.rows('Payments'), 'PayID', r1)) === p0, officeArList(tH).custs.filter(function (c) { return c.id === C; })[0].adv].join('|'), 'Part paid|Paid|100|true|100|0|true|true|true|0');
            var c3b = COR(tH, P1, { amt: 900 });
            EQ('B31-3b raised again: Part paid, balance 300, no overpaid', [PI(P1).Status, LP(P1).bal, LP(P1).over, c3b.over, c3b.rev, oB31Ev_(PI(P1)) === c3b.ev].join('|'), 'Part paid|300||0|3|true');
            // B31-4 party / quote
            var q4 = E(function () { COR(tH, P1, { cust: C2 }); }), q4b = E(function () { COR(tH, P1, { quote: 'CAE/Q/2026/999' }); });
            var P2 = quoteToPI(db, Q2, { amount: 100, date: new Date(2026, 10, 11) }), q4c = E(function () { COR(tH, P1, { quote: Q2 }); }), q4d = E(function () { COR(tH, P2, { cust: C2 }); });
            EQ('B31-4 party refused while a receipt of another customer is on it; unknown quote; a quote that has a live PI; party change on a PI with no money works', [q4, q4b, q4c, q4d, PI(P2).CustID].join('|'), 'PARTYRCT|' + r1 + '|BADINPUT|quote|QUOTEPI|' + P2 + '|no error|' + C2);
            COR(tH, P2, { cust: C }); COR(tH, P2, { quote: Q3 }); EQ('B31-4b quote of the same customer, no PI yet: moved', PI(P2).QuoteNo, Q3);
            // B31-5 Revise: new number, allocations move, old = Cancelled + ReplacedBy, money held the same, advance % written on the contract
            var n0 = db.rows('Proformas').length, rv = REV(tH, P1, { pct: 40 }, 'advance is 40 %');
            EQ('B31-5 Revise PI: one new PI at 40 % of the value, receipts moved to it, old stored Cancelled + ReplacedBy, new Replaces, contract AdvancePct 0.4, Log', [db.rows('Proformas').length - n0, rv.no === PI(P1).ReplacedBy, PI(rv.no).Replaces === P1, PI(P1).Status, PI(rv.no).Amount === Math.round(V1 * 0.4 * 100) / 100, rv.moved, allocSum_(db, 'PI', P1), allocSum_(db, 'PI', rv.no),
              find(db.rows('Jobs'), 'JobNo', J1).AdvancePct, PI(rv.no).Status, !!rv.url, /→ CAE\/PI\//.test(logL('Revise PI', P1)[0] || ''), /^CAE\/PI\/2026\/\d{3}$/.test(rv.no)].join('|'), '1|true|true|Cancelled|true|600|0|600|0.4|Part paid|true|true|true');
            EQ('B31-5b the replaced PI is no longer listed as open, the new one is; correcting the replaced one is refused; list shows the link', [LP(P1).bal, LP(P1).rep === rv.no, LP(rv.no).repl === P1, LP(rv.no).bal > 0, E(function () { COR(tH, P1, { amt: 100 }); }), E(function () { REV(tH, P1, { amt: 100 }); })].join('|'), '0|true|true|true|INVSTATE|Cancelled|INVSTATE|Cancelled');
            // B31-6 a revise that stopped after the new PI was made: a retry finishes it, no second PI
            var R6 = quoteToPI(db, Q3, { amount: 50, date: new Date(2026, 10, 14), force: true }); db.update('Proformas', PI(R6), { Replaces: PI(P2).PINo }); var n6 = db.rows('Proformas').length;
            var r6 = REV(tH, P2, { amt: 70 });
            EQ('B31-6 half-done revise finished once', [db.rows('Proformas').length - n6, r6.no, PI(P2).Status, PI(P2).ReplacedBy].join('|'), '0|' + R6 + '|Cancelled|' + R6);
            // B31-7 contract correct: PI exists -> the plain save still says PIMADE, the correction goes through, before -> after in the Log, follow-up named; Closed contract too
            var g = function () { rc(); return officeContractGet(tH, J1); }, ct = g(), d7 = { job: J1, ev: ct.ev, kind: 'WO', no: 'WO-991', date: '', pm: '', status: ct.status || 'Ongoing', notes: '', adv: 50, sdAmount: '', sdCheque: '', sdStatus: 'None' };
            var e7 = E(function () { rc(); officeContractSave(tH, d7); });
            rc(); var o7 = officeContractCorrect(tH, Object.assign({}, d7, { why: 'cash deal: advance is 50 %' }));
            EQ('B31-7 contract: plain Save = PIMADE; Correct changes the advance % after a PI, names the PI to revise, Log has before -> after + reason', [e7, String(find(db.rows('Jobs'), 'JobNo', J1).AdvancePct === '' ? 'default' : 'set'), (o7.follow || []).join('~').split('|').slice(0, 1).join(), /^PIREV\|/.test((o7.follow || [])[0] || ''), /advance %: 40 → 50/.test(logL('Correct contract', J1)[0] || ''), typeof o7.ev].join('|'), 'PIMADE|default|PIREV|true|true|number');
            EQ('B31-7b no reason, same values, stale ev refused', [E(function () { rc(); officeContractCorrect(tH, Object.assign({}, d7, { ev: o7.ev, why: '' })); }), E(function () { rc(); officeContractCorrect(tH, Object.assign({}, d7, { ev: o7.ev, adv: 50, why: 'again' })); }), E(function () { rc(); officeContractCorrect(tH, Object.assign({}, d7, { adv: 60, why: 'x y z' })); })].join('|'), 'BADINPUT|reason|NOTHING|STALE');
            db.update('Jobs', must(db, 'Jobs', 'JobNo', J1), { Status: 'Closed' }); ct = g(); var d8 = Object.assign({}, d7, { ev: ct.ev, status: 'Closed', notes: 'closed in error check' });
            EQ('B31-7c a Closed contract: Save = CLOSED, Correct works (notes), Cancelled stays read only', [E(function () { rc(); officeContractSave(tH, d8); }), (function () { rc(); officeContractCorrect(tH, Object.assign({}, d8, { why: 'note added' })); return find(db.rows('Jobs'), 'JobNo', J1).Notes; })()].join('|'), 'CLOSED|closed in error check');
            db.update('Jobs', must(db, 'Jobs', 'JobNo', J1), { Status: 'Ongoing' });
            // B31-8 numbers: advance asked / money held read the corrected data
            var l = officeArList(tH), cu = l.custs.filter(function (c) { return c.id === C; })[0];
            EQ('B31-8 customer view: advance asked = open balances of the live PIs only (new PI + the other quote\'s), the replaced PI counts 0; money on the new PI = 600', [cu.adv, LP(rv.no).bal + LP(R6).bal, LP(rv.no).paid, LP(P1).paid].join('|'), (LP(rv.no).bal + LP(R6).bal) + '|' + (LP(rv.no).bal + LP(R6).bal) + '|600|0');
          });
        } catch (e) { eq('B31pi block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
