        // ---- B32 (9 Dec, harness only): Correct invoice (Draft / Sent / Part paid / Paid), Correct receipt, Release / re-allocate, Refund, Correct credit / debit note.
        // B32-1 access, B32-2 Draft, B32-3 Sent -> AfterSent, B32-4 money received -> overpaid -> back, B32-5 advance set-off + VAT mode, B32-6 party / job / kind / cancelled,
        // B32-7 receipt, B32-8 release / re-allocate, B32-9 refund, B32-10 notes, B32-11 pages + gate
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b32h@t.com', 'b32a@t.com', 'b32d@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tH = add(em[0], { AC: 3, SC: 2 }), tA = add(em[1], { AC: 2, SC: 2 }), tD = add(em[2], oDir_());
          var E = function (f) { return String(err(f)).split('|').slice(0, 2).join('|'); }, N = 0, nn = function () { return 'bthirtytwo' + (100000000000 + (++N)); }, R2 = function (n) { return Math.round(n * 100) / 100; };
          var IM = function (t, x) { rc(); return officeInvMake(t, Object.assign({ nonce: nn() }, x)); }, RS = function (t, x) { rc(); return officeRcSave(t, Object.assign({ nonce: nn() }, x)); };
          var INV = function (n) { return find(db.rows('Invoices'), 'InvNo', n); }, PAY = function (n) { return find(db.rows('Payments'), 'PayID', n); }, NT = function (n) { return find(db.rows('Notes'), 'NoteNo', n); }, II = function (n) { return officeArList(tH).invs.filter(function (i) { return i.no === n; })[0]; };
          var COR = function (t, no, d, why) { rc(); return officeInvCorrect(t, no, oB32InvEv_(db, INV(no)), d, why === undefined ? 'rates agreed lower' : why); };
          var RCOR = function (t, id, d, why) { rc(); return officeRcCorrect(t, id, oB32RcEv_(db, PAY(id)), d, why === undefined ? 'typed wrong' : why); };
          var REL = function (t, id, mv, why) { rc(); return officeRcRelease(t, id, oB32RcEv_(db, PAY(id)), mv, why === undefined ? 'put on the wrong invoice' : why); };
          var NCOR = function (t, no, d, why) { rc(); return officeNoteCorrect(t, no, oB32NoteEv_(NT(no)), d, why === undefined ? 'agreed again' : why); };
          var logL = function (a, ref) { return db.rows('Log').filter(function (r) { return r.Action === a && String(r.Ref) === ref; }).map(function (r) { return String(r.Details); }); };
          var alRows = function (id) { return db.rows('Allocations').filter(function (a) { return String(a.PayID) === id; }).length; };
          var C = 'CUST-0941', C2 = 'CUST-0942', QA = 'CAE/Q/2026/941', QB = 'CAE/Q/2026/942', QC = 'CAE/Q/2026/943', QD = 'CAE/Q/2026/944', D = '2026-11-18';
          db.insert('Customers', [{ CustID: C, Name: 'B32 Client', PaymentDays: 10, Status: 'Active' }, { CustID: C2, Name: 'B32 Two', Status: 'Active' }]);
          db.insert('Sites', { SiteID: 'SITE-0941', CustID: C, Project: 'B32 site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0941'));
          var X = { CustID: C, SiteID: 'SITE-0941' };
          [QA, QB, QC, QD].forEach(function (q) { testQuote_(db, q, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 1000]], X); });
          var JA = quoteToJob(db, QA), JB = quoteToJob(db, QB), JC = quoteToJob(db, QC), JD = quoteToJob(db, QD);
          var A1 = IM(tA, { job: JA, kind: 'quote', date: D }).nos[0], B1 = IM(tA, { job: JB, kind: 'quote', date: D }).nos[0], C1 = IM(tA, { job: JC, kind: 'quote', date: D }).nos[0];
          var VP = num(INV(A1).VATPct), T0 = II(A1).tot, S0 = II(A1).sub;
          T = function (f) { try { f(); } catch (e) { eq('B32 crash after ' + (LAST || 'start').slice(0, 6), String(e && e.stack || e).replace(/\n\s+at /g, ' < ').slice(0, 500), 'no crash'); } };
          var LN = function (qty, rate, desc) { return [{ desc: desc || 'Ringlock standard 2.0 m', unit: 'pc', qty: qty, months: 1, rate: rate }]; };
          T(function () {
            EQ('B32-1 access: AC staff (not head) cannot correct an invoice / receipt / note, release or refund; head + Director can', [E(function () { COR(tA, A1, { m63: 'X-1' }); }), E(function () { rc(); officeRcCorrect(tA, 'CAE/MR/2026/001', 1, {}, 'x y z'); }), E(function () { rc(); officeNoteCorrect(tA, 'CAE/CN/2026/001', 1, {}, 'x y z'); }), E(function () { rc(); officeRcRelease(tA, 'CAE/MR/2026/001', 1, [], 'x y z'); }), E(function () { rc(); officeRcRefund(tA, { nonce: nn() }); }), INV(A1).Mushak63No === undefined || blank(INV(A1).Mushak63No)].join(), 'NOACCESS,NOACCESS,NOACCESS,NOACCESS,NOACCESS,true');
            // B32-2 a Draft invoice: qty, rate, description, dates, Mushak no in one go; Rev 1; no flag; PDF made once; Log before -> after + reason
            var m0 = made, c1 = COR(tH, A1, { lines: LN(8, 900, 'Ringlock standard 2.0 m (rev)'), date: '2026-11-17', due: '2026-12-10', m63: 'M63-77' }, 'cash deal: 8 pcs at 900');
            var sub1 = 7200, tot1 = R2(sub1 + sub1 * VP);
            EQ('B32-2 Draft invoice corrected: lines, totals, dates, Mushak no, Rev 1, Sent (B35: its PDF was made), no flag, PDF once, Log before -> after + reason', [II(A1).sub, II(A1).tot, II(A1).bal, oDay_(INV(A1).InvDate), II(A1).due, II(A1).m63, INV(A1).Rev, INV(A1).Status, c1.after, c1.rev, made - m0, !!c1.url, c1.over,
              oB32Lines_(db, A1).length, oUncell_(oB32Lines_(db, A1)[0].Description), logL('Correct invoice', A1).length, /lines: 1000/.test(logL('Correct invoice', A1)[0] || '') && /cash deal: 8 pcs at 900/.test(logL('Correct invoice', A1)[0] || '')].join('|'),
              [sub1, tot1, tot1, '2026-11-17', '2026-12-10', 'M63-77', 1, 'Sent', false, 1, 1, true, 0, 1, 'Ringlock standard 2.0 m (rev)', 1, true].join('|'));
            EQ('B32-2b nothing changed, stale, no reason, bad numbers, future date, 0 lines refused', [E(function () { COR(tH, A1, { m63: 'M63-77' }); }), E(function () { rc(); officeInvCorrect(tH, A1, 1, { m63: 'x' }, 'x y z'); }), E(function () { COR(tH, A1, { m63: 'M63-78' }, ''); }), E(function () { COR(tH, A1, { lines: LN(0, 900) }); }), E(function () { COR(tH, A1, { lines: LN(1, -5) }); }),
              E(function () { COR(tH, A1, { date: '2999-01-01' }); }), E(function () { COR(tH, A1, { lines: [] }); }), INV(A1).Rev].join('|'), 'NOTHING|STALE|BADINPUT|reason|BADINPUT|line 1 quantity|BADINPUT|line 1 rate|BADINPUT|invoice date|BADINPUT|lines|1');
            COR(tH, A1, { lines: [{ desc: 'Ringlock standard 2.0 m', unit: 'pc', qty: 8, months: 1, rate: 900 }, { desc: 'Transport', unit: 'lot', qty: 1, months: '', rate: 500 }] });
            EQ('B32-2c a line added, then one removed: totals follow, rows match', [II(A1).sub, oB32Lines_(db, A1).length].join('|'), '7700|2');
            EQ('B32-2c2 one stored line is never used twice (at given on one row, left out on the next)', E(function () { COR(tH, A1, { lines: [{ at: 1, desc: 'Transport', unit: 'lot', qty: 1, months: '', rate: 500 }, { desc: 'Transport', unit: 'lot', qty: 1, months: '', rate: 500 }] }); }), 'BADINPUT|lines');
            COR(tH, A1, { lines: LN(8, 900) }); EQ('B32-2d the extra line removed again (row deleted)', [II(A1).sub, oB32Lines_(db, A1).length, INV(A1).Rev].join('|'), '7200|1|3');
            // B32-3 Sent invoice: the flag; email-sent marks it too; a resend clears it (officeDocEmail path is covered by B31)
            rc(); if (String(INV(A1).Status) === 'Draft') officeInvSend(tH, A1, II(A1).ev, 'M63-77'); var c3 = COR(tH, A1, { lines: LN(8, 950) }, 'rate 950 after all');
            EQ('B32-3 Sent invoice corrected: stays Sent, flagged corrected after sending, Rev 4', [INV(A1).Status, c3.after, II(A1).bal, INV(A1).AfterSent, INV(A1).Rev].join('|'), 'Sent|true|' + R2(7600 + 7600 * VP) + '|Yes|4');
            // B32-4 money received: Part paid -> cut below the money = Paid + overpaid (never blocked) -> raised again = Part paid
            var tot4 = II(A1).tot, r1 = RS(tA, { cust: C, date: '2026-11-19', method: 'Cash', amt: 5000, alloc: [{ type: 'INV', no: A1, amt: 5000 }] }).id, a0 = JSON.stringify(db.rows('Allocations').filter(function (a) { return a.PayID === r1; })), p0 = JSON.stringify(PAY(r1));
            var s4 = INV(A1).Status, c4 = COR(tH, A1, { lines: LN(4, 900) }, 'half delivered');
            EQ('B32-4 below the money received: Paid + overpaid, never blocked; receipt + allocation untouched', [s4, INV(A1).Status, c4.over, II(A1).over || 0, II(A1).bal, JSON.stringify(db.rows('Allocations').filter(function (a) { return a.PayID === r1; })) === a0, JSON.stringify(PAY(r1)) === p0].join('|'), 'Part paid|Paid|' + R2(5000 - R2(3600 + 3600 * VP)) + '|' + R2(5000 - R2(3600 + 3600 * VP)) + '|0|true|true');
            var c4b = COR(tH, A1, { lines: LN(8, 900) }); EQ('B32-4b raised again: Part paid, owes the rest, no overpaid', [INV(A1).Status, II(A1).bal, c4b.over].join('|'), 'Part paid|' + R2(tot1 - 5000) + '|0');
            COR(tH, A1, { lines: LN(4, 900) }, 'again half');
            // B32-5 advance set off + VAT mode
            var pB = quoteToPI(db, QB, { amount: 1000, date: new Date(2026, 10, 10) }), alB = nextIds(db, 'AL', 1)[0]; db.insert('Allocations', { AllocID: alB, PayID: 'MR-B32-ADV', DocType: 'PI', DocNo: pB, Amount: 1000 }); // the job holds an advance of 1000 (CodeRabbit: a set-off is limited to it)
            var e5a = E(function () { COR(tH, B1, { adv: 99999999 }); }); COR(tH, B1, { adv: 1000 }, 'advance of 1000 was paid');
            EQ('B32-5 advance set off: above the total refused, 1000 set off -> due falls by 1000, balance follows, Log', [e5a, INV(B1).AdvanceAdjusted, II(B1).amt, II(B1).bal, /AdvanceAdjusted: 0 → 1000/.test(logL('Correct invoice', B1)[0] || '')].join('|'), 'BADINPUT|advance set off above the total|1000|' + R2(II(B1).tot - 1000) + '|' + R2(II(B1).tot - 1000) + '|true');
            COR(tH, B1, { adv: 0 }); db.update('Allocations', db.rows('Allocations').filter(function (a) { return a.AllocID === alB; })[0], { Amount: 0 }); var v1 = COR(tH, B1, { vat: 'none' }, 'VAT exempt customer'), tn = II(B1);
            EQ('B32-5b VAT mode none: total = subtotal, VAT 0', [tn.sub, tn.tot, tn.vat, INV(B1).VATPct].join('|'), [S0, S0, 0, 0].join('|'));
            COR(tH, B1, { vat: 'incl', vatPct: 10 }); EQ('B32-5c VAT included at 10 %: total = subtotal, VAT = part of it', [II(B1).tot, II(B1).vat, II(B1).incl].join('|'), [S0, R2(S0 * 0.1 / 1.1), true].join('|'));
            COR(tH, B1, { vat: 'add', vatPct: 15 }); EQ('B32-5d added again at 15 %', [II(B1).tot, II(B1).incl].join('|'), R2(S0 * 1.15) + '|false');
            // B32-6 party / job / kind / cancelled
            var r6 = RS(tA, { cust: C, date: '2026-11-20', method: 'Cash', amt: 100, alloc: [{ type: 'INV', no: C1, amt: 100 }] }).id;
            var e6 = E(function () { COR(tH, C1, { cust: C2 }); });
            officeCnMake(tA, { nonce: nn(), inv: C1, date: D, amt: 115, reason: 'x y' }); rc(); var cn1 = db.rows('Notes').filter(function (n) { return String(n.InvNo) === C1 && n.Kind === 'CN'; })[0].NoteNo;
            db.update('Allocations', db.rows('Allocations').filter(function (a) { return a.PayID === r6; })[0], { Amount: 0 }); // the receipt of the same customer stays; party change must also see credit notes
            var e6b = E(function () { COR(tH, C1, { cust: C2 }); }), e6c = E(function () { COR(tH, C1, { job: 'J-NOPE' }); }), e6d = E(function () { COR(tH, C1, { job: JD }); });
            EQ('B32-6 party change refused with a credit note on the invoice (names the amount); unknown job refused; job of the same customer moves it', [e6b, e6c, INV(C1).JobNo === JD, e6d].join('|'), 'INVCN|115|BADINPUT|job|true|no error');
            rc(); officeInvCancel(tH, B1, II(B1).ev, 'cancelled for test'); EQ('B32-6b a cancelled invoice cannot be corrected', E(function () { COR(tH, B1, { m63: 'zz' }); }), 'INVSTATE|Cancelled');
            db.update('Invoices', INV(C1), { Kind: 'Hire' }); EQ('B32-6c hire / stage / advance invoice: job change refused naming the kind', E(function () { COR(tH, C1, { job: JC }); }), 'BILLKIND|Hire'); db.update('Invoices', INV(C1), { Kind: 'Service' });
          });
          // receipts
          var K1 = IM(tA, { job: JC, kind: 'quote', date: D }).nos[0];
          T(function () {
            var r7 = RS(tA, { cust: C, date: '2026-11-19', method: 'Cheque', ref: 'CHQ-1', bank: 'City', amt: 3000, vds: 100, alloc: [{ type: 'INV', no: K1, amt: 2000 }] }).id;
            var m0 = made, c7 = RCOR(tH, r7, { date: '2026-11-20', method: 'Bank transfer', ref: 'TT-9', bank: 'BRAC', amt: 3500 }, 'amount and method typed wrong');
            EQ('B32-7 receipt corrected: amount, date, method, ref, bank; cheque status NA; Rev 1; no flag (never sent); free follows; PDF once; Log', [PAY(r7).Amount, oDay_(PAY(r7).PayDate), PAY(r7).Method, PAY(r7).RefNo, PAY(r7).Bank, PAY(r7).ChequeStatus, PAY(r7).Rev, c7.after, c7.free, made - m0, !!c7.url, /Amount: 3000 → 3500/.test(logL('Correct receipt', r7)[0] || '')].join('|'), '3500|2026-11-20|Bank transfer|TT-9|BRAC|NA|1|false|1500|1|true|true');
            EQ('B32-7b below what is applied refused (names the applied sum); party change with money applied refused; same values, stale, no reason', [E(function () { RCOR(tH, r7, { amt: 1000 }); }), E(function () { RCOR(tH, r7, { cust: C2 }); }), E(function () { RCOR(tH, r7, { amt: 3500 }); }), E(function () { rc(); officeRcCorrect(tH, r7, 1, { amt: 4000 }, 'x y z'); }), E(function () { RCOR(tH, r7, { amt: 4000 }, ''); })].join('|'), 'RCALLOC|2000|RCPARTY|' + K1 + '|NOTHING|STALE|BADINPUT|reason');
            RCOR(tH, r7, { method: 'Cheque', ref: 'CHQ-2' }); EQ('B32-7c back to a cheque: Pending, ref kept; a cheque with no ref refused', [PAY(r7).ChequeStatus, E(function () { RCOR(tH, r7, { method: 'Pay order', ref: '' }); })].join('|'), 'Pending|BADINPUT|reference no.');
            rc(); officeRcCheque(tA, r7, 'Cleared'); RCOR(tH, r7, { method: 'Pay order', ref: 'PO-4' }); EQ('B32-7d a cleared cheque stays Cleared when changed to a pay order', PAY(r7).ChequeStatus, 'Cleared');
            log_(db, 'Receipt emailed', r7, 'To x'); var c7b = RCOR(tH, r7, { bank: 'Prime' }); EQ('B32-7e emailed receipt corrected: flagged after sending', [c7b.after, PAY(r7).AfterSent].join('|'), 'true|Yes');
            db.update('Payments', PAY(r7), { ChequeStatus: 'Cancelled' }); EQ('B32-7f a cancelled receipt cannot be corrected', E(function () { RCOR(tH, r7, { bank: 'x' }); }), 'RCSTATE|Cancelled'); db.update('Payments', PAY(r7), { ChequeStatus: 'Cleared' });
          });
          // B32-8 release / re-allocate: money put on the wrong invoice moves to another invoice / back on account; reversal row + new row, nothing deleted
          var K2 = IM(tA, { job: JB, kind: 'quote', date: D }).nos[0], K3 = (function () { testQuote_(db, 'CAE/Q/2026/945', 'Rental', [['RL-STD-20', 'x', 'pc', 1, 1, 1000]], X); var j = quoteToJob(db, 'CAE/Q/2026/945'); return IM(tA, { job: j, kind: 'quote', date: D }).nos[0]; })(), r8;
          T(function () {
            var tot2 = II(K2).tot, tot3 = II(K3).tot; r8 = RS(tA, { cust: C, date: '2026-11-19', method: 'Cash', amt: R2(tot2 + 500), alloc: [{ type: 'INV', no: K2, amt: tot2 }] }).id;
            var n0 = db.rows('Allocations').length, e1 = E(function () { REL(tA, r8, [{ type: 'INV', no: K2, amt: 100, to: 'acct' }]); });
            var rl = REL(tH, r8, [{ type: 'INV', no: K2, amt: 700, to: 'acct' }], 'wrong invoice, 700 belongs elsewhere');
            EQ('B32-8 release 700 to on account: one reversal row, invoice owes 700 again (Part paid), receipt free = 500 + 700, nothing deleted, Log', [e1, db.rows('Allocations').length - n0, INV(K2).Status, II(K2).bal, rl.free, rl.moved, logL('Release receipt', r8).length, /→ on account/.test(logL('Release receipt', r8)[0] || '')].join('|'), 'NOACCESS|1|Part paid|700|1200|700|1|true');
            var rl2 = REL(tH, r8, [{ type: 'INV', no: K2, amt: 300, to: { type: 'INV', no: K3 } }], 'move to the other invoice');
            EQ('B32-8b re-allocate 300 to another invoice: two rows (-300, +300); K2 owes 1000, K3 owes 300 less; free unchanged', [II(K2).bal, II(K3).bal === R2(tot3 - 300), rl2.free, allocSum_(db, 'INV', K3), db.rows('Allocations').length - n0, INV(K3).Status].join('|'), '1000|true|1200|300|3|Part paid');
            EQ('B32-8c refusals: above what the receipt put on the document, no allocation there, unknown target, same target, over the target\'s balance, stale, no reason, empty', [
              E(function () { REL(tH, r8, [{ type: 'INV', no: K2, amt: 99999, to: 'acct' }]); }), E(function () { REL(tH, r8, [{ type: 'INV', no: K1, amt: 1, to: 'acct' }]); }), E(function () { REL(tH, r8, [{ type: 'INV', no: K2, amt: 1, to: { type: 'INV', no: 'CAE/INV/2026/9999' } }]); }),
              E(function () { REL(tH, r8, [{ type: 'INV', no: K2, amt: 1, to: { type: 'INV', no: K2 } }]); }), E(function () { REL(tH, r8, [{ type: 'INV', no: K2, amt: 100, to: { type: 'INV', no: K3 } }, { type: 'INV', no: K2, amt: 100, to: { type: 'INV', no: K3 } }]); }), E(function () { rc(); officeRcRelease(tH, r8, 1, [{ type: 'INV', no: K2, amt: 1, to: 'acct' }], 'x y z'); }), E(function () { REL(tH, r8, [{ type: 'INV', no: K2, amt: 1, to: 'acct' }], ''); }), E(function () { REL(tH, r8, []); })].join('|'),
              'BADINPUT|move 1 amount above what this receipt put on it|BADINPUT|move 1 document|BADINPUT|document CAE/INV/2026/9999|BADINPUT|move 1 target|BADINPUT|move 2 document|STALE|BADINPUT|reason|BADINPUT|moves');
          });
          // B32-9 refund of money on account (never applied): only what is free; one refund per nonce; cancel puts it back; the receipt's amount cannot fall below applied + refunded
          T(function () {
            var free0 = R2(payAvailable(db, PAY(r8))), nonce = nn(), RF = function (x) { rc(); return officeRcRefund(tH, Object.assign({ nonce: nonce, id: r8, ev: oB32RcEv_(db, PAY(r8)), date: '2026-11-19', amt: 400, method: 'Bank transfer', ref: 'RF-TT-1', bank: 'BRAC', reason: 'customer overpaid, refunded' }, x)); };
            EQ('B32-9 refusals: AC staff, more than free, no reason, cheque without ref, future date, bad nonce', [E(function () { rc(); officeRcRefund(tA, { nonce: nn(), id: r8 }); }), E(function () { RF({ amt: free0 + 1 }); }), E(function () { RF({ reason: '' }); }), E(function () { RF({ method: 'Cheque', ref: '' }); }), E(function () { RF({ date: '2999-01-01' }); }), E(function () { RF({ nonce: 'x' }); })].join('|'), 'NOACCESS|NOFREE|' + free0 + '|BADINPUT|reason|BADINPUT|reference no.|BADINPUT|date|BADINPUT|nonce');
            LAST = '9-f1'; var f1 = RF({}), f1b = RF({});
            EQ('B32-9b refund 400: RF number, money on account falls by 400, a retry with the same nonce = the same refund, one row; Log', [/^CAE\/RF\/2026\/\d{3}$/.test(f1.rf), f1.free === R2(free0 - 400), f1b.again === true && f1b.rf === f1.rf, db.rows('Refunds').filter(function (r) { return r.Nonce === nonce; }).length, R2(payAvailable(db, PAY(r8))), logL('Refund made', f1.rf).length].join('|'), 'true|true|true|1|' + R2(free0 - 400) + '|1');
            LAST = '9-got'; var got = R2(sum(db.rows('Allocations').filter(function (a) { return a.PayID === r8; }), function (a) { return num(a.Amount); })), amt8 = R2(num(PAY(r8).Amount));
            EQ('B32-9c the receipt\'s amount cannot fall below applied + refunded; down to exactly that is fine', [E(function () { RCOR(tH, r8, { amt: R2(got + 400 - 1) }); }), (function () { RCOR(tH, r8, { amt: R2(got + 400) }); return R2(payAvailable(db, PAY(r8))); })()].join('|'), 'RCALLOC|' + got + '|0');
            LAST = '9-cx'; rc(); var cx = officeRfCancel(tH, f1.rf, 'refund bounced back'); EQ('B32-9d refund cancelled: the money is on account again; cancelled twice refused; unknown refused; AC staff refused', [cx.rf === f1.rf, R2(payAvailable(db, PAY(r8))), E(function () { rc(); officeRfCancel(tH, f1.rf, 'again'); }), E(function () { rc(); officeRfCancel(tH, 'CAE/RF/2026/999', 'x y z'); }), E(function () { rc(); officeRfCancel(tA, f1.rf, 'x y z'); })].join('|'), 'true|400|RCSTATE|Cancelled|NOTFOUND|NOACCESS');
          });
          // B32-10 credit / debit notes
          T(function () {
            var bal2 = II(K2).bal;
            rc(); officeCnMake(tA, { nonce: nn(), inv: K2, date: D, amt: 230, reason: 'rate agreed' }); var cn = db.rows('Notes').filter(function (n) { return String(n.InvNo) === K2 && n.Kind === 'CN'; })[0].NoteNo;
            var m0 = made, c1 = NCOR(tH, cn, { tot: 115, reason: 'only 100 + VAT credited', date: '2026-11-19' }, 'credit was too high');
            EQ('B32-10 credit note corrected: total 230 -> 115 (VAT 15 % kept), reason, date; invoice owes the difference again; Rev 1; Draft = no flag; PDF once; Log', [noteTotal_(NT(cn)), NT(cn).Amount, oUncell_(NT(cn).Reason), II(K2).bal, c1.rev, c1.after, made - m0, !!c1.url, /total: 230 → 115/.test(logL('Correct credit note', cn)[0] || '')].join('|'), '115|100|only 100 + VAT credited|' + R2(bal2 - 115) + '|1|false|1|true|true');
            var c2 = NCOR(tH, cn, { vatPct: 0, tot: 100 }, 'no VAT on this credit'); EQ('B32-10b VAT 0 %: total 100 = amount 100', [NT(cn).Amount, NT(cn).VATPct, noteTotal_(NT(cn)), II(K2).bal].join('|'), '100|0|100|' + R2(bal2 - 100));
            var c3 = NCOR(tH, cn, { inv: K3 }, 'raised on the wrong invoice'); EQ('B32-10c invoice link moved: K2 owes the credit back, K3 owes 100 less; other customer / Draft / unknown refused', [NT(cn).InvNo === K3, II(K2).bal === bal2, E(function () { NCOR(tH, cn, { inv: 'CAE/INV/2026/9999' }); }), E(function () { NCOR(tH, cn, { inv: A1 }); }) ].join('|'), 'true|true|NOTFOUND|no error'); NCOR(tH, cn, { inv: K3 });
            var big = NCOR(tH, cn, { tot: 99999 }, 'typed too much'); EQ('B32-10d a credit above what is owed: not blocked, invoice shown overpaid, Sent invoice -> note flagged only when the note was sent', [big.over > 0, NT(cn).AfterSent === 'Yes' || blank(NT(cn).AfterSent)].join('|'), 'true|true');
            NCOR(tH, cn, { tot: 100 }); db.update('Notes', NT(cn), { Status: 'Sent' }); var c5 = NCOR(tH, cn, { reason: 'wording fixed' }, 'wording'); EQ('B32-10e a Sent note: flagged corrected after sending; a cancelled note refused; unknown refused; same values refused; stale', [c5.after, (function () { db.update('Notes', NT(cn), { Status: 'Cancelled' }); return E(function () { NCOR(tH, cn, { reason: 'x' }); }); })(), E(function () { rc(); officeNoteCorrect(tH, 'CAE/CN/2026/9999', 1, {}, 'x y z'); }), E(function () { rc(); officeNoteCorrect(tH, cn, 1, { reason: 'q' }, 'x y z'); })].join('|'), 'true|NOTESTATE|Cancelled|NOTFOUND|NOTESTATE|Cancelled');
            db.update('Notes', NT(cn), { Status: 'Sent' });
            // debit note: amount down below what is received = overpaid
            var dn = nextId(db, 'DN', new Date(2026, 10, 18)); db.insert('Notes', { NoteNo: dn, Kind: 'DN', NoteDate: new Date(2026, 10, 18), JobNo: JD, CustID: C, Reason: 'damage', Amount: 1000, VATPct: 0.15, Status: 'Sent', MadeBy: 'x' });
            var rd = RS(tA, { cust: C, date: '2026-11-19', method: 'Cash', amt: 1150, alloc: [{ type: 'DN', no: dn, amt: 1150 }] }).id, d1 = NCOR(tH, dn, { tot: 575, vatPct: 15 }, 'repair rate lower');
            EQ('B32-10f debit note cut below the money received: total 575, overpaid 575, receipt + allocation untouched, flagged after sending, never blocked', [noteTotal_(NT(dn)), d1.over, d1.after, allocSum_(db, 'DN', dn), PAY(rd).Amount, logL('Correct debit note', dn).length].join('|'), '575|575|true|1150|1150|1');
          });
          // B32-11 the new calls are on the web list and gated; messages name the route
          T(function () {
            var L = ['officeInvCorrect', 'officeRcCorrect', 'officeRcRelease', 'officeRcRefund', 'officeRfCancel', 'officeNoteCorrect'];
            EQ('B32-11 every new call is on the web list and starts with officeGate_', L.filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_\(token/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all', 'all');
          });
        } catch (e) { eq('B32 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
