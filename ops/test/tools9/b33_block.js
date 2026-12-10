        // ---- B33 (9 Dec, harness only): Correct accepted quote, PO, vendor bill, expense, stock-in (moves re-posted for the difference), supplier payment, the sweep table.
        // B33-1 access, B33-2 quote, B33-3 PO, B33-4 bill, B33-5 payment, B33-6 expense, B33-7 stock-in, B33-8 sweep + challan check, B33-9 gate
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b33h@t.com', 'b33a@t.com', 'b33d@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); e5.cdel('OSG_N:' + e); }); };
          var tH = add(em[0], { AC: 3, SC: 2, PR: 3, YW: 3 }), tA = add(em[1], { AC: 2, SC: 2, PR: 2, YW: 2 }), tD = add(em[2], oDir_());
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } }, N = 0, nn = function () { return 'bthirtythree' + (100000000000 + (++N)); }, R2 = function (n) { return Math.round(n * 100) / 100; };
          var logL = function (a, ref) { return db.rows('Log').filter(function (r) { return r.Action === a && String(r.Ref) === ref; }).map(function (r) { return String(r.Details); }); };
          var at = function (c, l) { return Math.round(((oStQty_(db)[c] || {})[l] || 0) * 1000) / 1000; };
          var C = 'CUST-0331', C2 = 'CUST-0332', QA = 'CAE/Q/2026/931', QB = 'CAE/Q/2026/932', D = '2026-11-18', X = { CustID: C, SiteID: 'SITE-0331' };
          db.insert('Customers', [{ CustID: C, Name: 'B33 Client', PaymentDays: 10, Status: 'Active' }, { CustID: C2, Name: 'B33 Two', Status: 'Active' }]);
          db.insert('Sites', [{ SiteID: 'SITE-0331', CustID: C, Project: 'B33 site', Address: 'x' }, { SiteID: 'SITE-0332', CustID: C2, Project: 'B33 site two', Address: 'y' }]); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0331')); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0332'));
          [QA, QB].forEach(function (q) { testQuote_(db, q, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 1000]], X); });
          var JA = quoteToJob(db, QA), JB = quoteToJob(db, QB);
          db.insert('Locations', [{ LocID: 'LOC-Y2', Name: 'B33 yard two', Type: 'Yard', Status: 'Active' }]); db.insert('Suppliers', [{ SupID: 'SUP-0331', Name: 'B33 Pipe Ltd', Status: 'Active' }, { SupID: 'SUP-0332', Name: 'B33 Tube Co', Status: 'Active' }]);
          db.insert('Items', [{ ItemCode: 'SV-B33', Name: 'B33 transport', Unit: 'trip', StockTracked: 'No', Status: 'Active' }, { ItemCode: 'RM-B33', Name: 'B33 plate', Unit: 'kg', StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'RM-B33B', Name: 'B33 plate B', Unit: 'kg', StockTracked: 'Yes', Status: 'Active' }]);
          var QT = function (t, no) { rc(); return officeQuoteForm(t, no, true).quote; };
          var QD = function (t, no, mut) { var f = QT(t, no), d = { no: f.no, ev: f.ev, type: f.type, cust: f.cust, site: f.site, attention: f.attention, subject: f.subject, date: f.date, valid: f.valid, prep: f.prep, adv: f.adv, vat: f.vat, cash: f.cash,
            lines: f.lines.map(function (l) { return { code: l.code, desc: l.desc, qty: l.qty, unit: l.unit, opt: l.opt, chosen: l.chosen, basis: l.basis, dim: l.dim, rate: l.rate }; }) }; if (mut) mut(d); return d; };
          var QC = function (t, no, mut, why) { rc(); return officeQuoteCorrect(t, QD(t, no, mut), why === undefined ? 'rate agreed again' : why); };
          var Q = function (no) { return find(db.rows('Quotes'), 'QuoteNo', no); }, T2 = function (f) { try { f(); } catch (e) { eq('B33 crash after ' + (LAST || 'start').slice(0, 6), String(e && e.stack || e).replace(/\n\s+at /g, ' < ').slice(0, 600), 'no crash'); } };
          // B33-1 access: staff below the head cannot correct; head and Director can reach every call
          T2(function () {
            EQ('B33-1 access: AC 2 / PR 2 / YW 2 staff refused on every B33 correction',
              [E(function () { rc(); officeQuoteCorrect(tA, QD(tH, QA), 'a good reason'); }), E(function () { rc(); officePoCorrect(tA, 'CAE/PO/2026/001', 1, {}, 'a good reason'); }), E(function () { rc(); officeBillCorrect(tA, 'BILL-00001', 1, {}, 'a good reason'); }),
                E(function () { rc(); officeExpCorrect(tA, 'EXP-00001', 1, {}, 'a good reason'); }), E(function () { rc(); officeStockInCorrect(tA, 'GRN-00001', 1, {}, 'a good reason'); }), E(function () { rc(); officePvCorrect(tA, 'CAE/PV/2026/001', 1, {}, 'a good reason'); })].join(','),
              'NOACCESS,NOACCESS,NOACCESS,NOACCESS,NOACCESS,NOACCESS');
          });
          // B33-2 accepted quote (it has a job): the normal save is locked, the head's correction is not
          T2(function () {
            E(function () { QC(tH, QA, null, 'normalise the seeded rows'); }); var lgP = logL('Correct quote', QA).length; // the seeded quote is stored as the app would: the first unchanged correction writes the normalised cells, the next one is NOTHING
            var INVA = officeInvMake(tA, { nonce: nn(), job: JA, kind: 'quote', date: D }).nos[0], q0 = Q(QA), tot0 = oCuQTot_(db, q0, QA), st0 = String(q0.Status), rev0 = num(q0.Rev) || 0;
            EQ('B33-2a locked: normal save QLOCKED, form without cor QLOCKED, Correct by a non-head NOACCESS, no reason refused, nothing changed refused',
              [E(function () { rc(); officeQuoteSave(tH, QD(tH, QA)); }), E(function () { rc(); officeQuoteForm(tH, QA); }), E(function () { rc(); officeQuoteCorrect(tA, QD(tH, QA), 'a good reason'); }), E(function () { QC(tH, QA, null, ''); }), E(function () { QC(tH, QA, null); })].join(','), 'QLOCKED,QLOCKED,NOACCESS,BADINPUT|reason,NOTHING');
            var m0 = made, r1 = QC(tH, QA, function (d) { d.lines[0].qty = 12; d.lines[0].rate = 900; d.adv = 40; }, 'client agreed 12 pcs at 900');
            var q1 = Q(QA), tot1 = oCuQTot_(db, q1, QA), ls = oQLines_(db, QA);
            EQ('B33-2b qty + rate + advance corrected: lines written, status kept, Rev +1, flagged corrected after sending, same job, PDF replaced once, Log before -> after + reason',
              [ls.length, num(ls[0].Qty), num(ls[0].Rate), String(q1.Status) === st0, num(q1.Rev), String(q1.AfterSent), R2(num(q1.AdvancePct) * 100), String(oQJob_(db, QA).JobNo) === String(JA), made - m0, !!r1.pdf || r1.pdfErr === 1,
                logL('Correct quote', QA).slice(lgP).length, /lines: 10000 \(1\) → 10800 \(1\)/.test(logL('Correct quote', QA).slice(lgP)[0] || ''), /advance %/.test(logL('Correct quote', QA).slice(lgP)[0] || ''), /client agreed 12 pcs at 900/.test(logL('Correct quote', QA).slice(lgP)[0] || '')].join('|'),
              [1, 12, 900, true, rev0 + 1, 'Yes', 40, true, 1, true, 1, true, true, true].join('|'));
            EQ('B33-2c what to correct next comes back: contract value before -> after, the invoice to check', [r1.cor.follow.filter(function (f) { return /^CVAL\|/.test(f); }).length, r1.cor.follow.filter(function (f) { return f === 'INVCHK|1'; }).length, r1.cor.af, tot1 > tot0 || tot1 < tot0].join('|'), '1|1|true|true');
            EQ('B33-2d the invoice is not changed silently by the quote correction (Rev stays 0)', num(find(db.rows('Invoices'), 'InvNo', INVA).Rev) || 0, 0);
            // a PI that no longer matches the advance is flagged
            var pi = quoteToPI(db, QA, { amount: 1000, date: new Date(2026, 10, 18), description: 'Advance', force: true }); var r2c = QC(tH, QA, function (d) { d.lines[0].rate = 950; }, 'rate 950 after all');
            EQ('B33-2e a live PI that no longer matches the advance is flagged (PIREV with the PI no. and the amount it should be)', r2c.cor.follow.filter(function (f) { return /^PIREV\|/.test(f); }).length, 1);
            // party: the contract + its documents must already be on the new customer
            var e2f = E(function () { QC(tH, QA, function (d) { d.cust = C2; d.site = 'SITE-0332'; }); });
            EQ('B33-2f party change refused while the PI / invoice stay on the old customer (names them)', [e2f.split('|')[0], e2f.indexOf(INVA) >= 0, e2f.indexOf(pi) >= 0].join('|'), 'QPARTY|true|true');
            // party change on a contract with no documents moves the job too
            var r2g = QC(tH, QB, function (d) { d.cust = C2; d.site = 'SITE-0332'; }, 'wrong client picked');
            EQ('B33-2g party corrected where no PI / invoice exists: quote + contract on the new customer', [String(Q(QB).CustID), String(oQJob_(db, QB).CustID)].join('|'), C2 + '|' + C2);
            // VAT mode + cash
            var r2h = QC(tH, QB, function (d) { d.vat = 'none'; d.cash = true; }, 'no VAT, cash accepted');
            EQ('B33-2h VAT mode none + cash accepted corrected', [oB4Mode_(Q(QB)), cashOk_(Q(QB))].join('|'), 'none|true');
            EQ('B33-2i cancelled / stale refused', [E(function () { rc(); officeQuoteCorrect(tH, Object.assign(QD(tH, QB), { ev: 1 }), 'a good reason'); }), (function () { var k = Q(QB).Status; db.update('Quotes', Q(QB), { Status: 'Cancelled' }); var e = E(function () { QC(tH, QB, function (d) { d.adv = 10; }); }); db.update('Quotes', Q(QB), { Status: k }); return e; })()].join(','), 'STALE,QLOCKED');
            EQ('B33-2j an editable (Draft, no job) quote is not corrected here: QNOTLOCKED', (function () { testQuote_(db, 'CAE/Q/2026/933', 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 1, 1, 100]], X); var d = QD(tH, 'CAE/Q/2026/933'); d.adv = 10; return E(function () { rc(); officeQuoteCorrect(tH, d, 'a good reason'); }); })(), 'QNOTLOCKED');
          });
          // B33-3 purchase order
          var P1;
          T2(function () {
            var base = { nonce: nn(), sup: 'SUP-0331', date: '2026-11-18', to: 'LOC-YARD', vat: 15, notes: 'B33', lines: [{ item: 'TC-TUBE-3', qty: 10, rate: 900 }, { item: 'SV-B33', qty: 1, unit: 'trip', rate: 2000 }] };
            rc(); P1 = officePoSave(tA, base).no; var PO = function (n) { return find(db.rows('POs'), 'PONo', n || P1); }, PL = function () { return oB10PoLines_(db, P1); };
            var POC = function (d, why) { rc(); return officePoCorrect(tH, P1, oB10PoEv_(db, PO()), d, why === undefined ? 'supplier revised the rate' : why); };
            EQ('B33-3a a Draft PO is edited, not corrected (POSTATE|Draft)', E(function () { POC({ notes: 'x y' }); }), 'POSTATE|Draft');
            rc(); officePoSend(tA, P1, oB10PoEv_(db, PO()));
            var ln = function (qty, rate, extra) { return PL().map(function (l, i) { return { id: String(l.LineID), item: oUncell_(l.ItemCode), desc: oUncell_(l.Description), unit: oUncell_(l.Unit), qty: i === 0 ? qty : num(l.Qty), rate: i === 0 ? rate : num(l.Rate) }; }).concat(extra || []); };
            var m0 = made, c1 = POC({ lines: ln(10, 850), notes: 'rate cut to 850', vat: 10 });
            EQ('B33-3b Sent PO corrected: rate, VAT, note; Rev 1; flagged corrected after sending; stays Sent; PDF replaced once; Log before -> after + reason',
              [num(PL()[0].Rate), R2(num(PO().VATPct) * 100), oUncell_(PO().Notes), num(PO().Rev), String(PO().AfterSent), String(PO().Status), made - m0, !!c1.url || c1.pdfErr === 1, logL('Correct PO', P1).length, /lines: 11000 \(2\) → 10500 \(2\)/.test(logL('Correct PO', P1)[0] || ''), /supplier revised the rate/.test(logL('Correct PO', P1)[0] || '')].join('|'),
              [850, 10, 'rate cut to 850', 1, 'Yes', 'Sent', 1, true, 1, true, true].join('|'));
            POC({ lines: ln(10, 850, [{ item: 'SV-B33', desc: 'B33 extra trip', unit: 'trip', qty: 2, rate: 500 }]) }); EQ('B33-3c a line added', PL().length, 3);
            POC({ lines: ln(10, 850).slice(0, 2) }); EQ('B33-3d the extra line removed again (row deleted)', PL().length, 2);
            rc(); officePoReceive(tH, { nonce: nn(), no: P1, date: '2026-11-19', lines: [{ item: 'TC-TUBE-3', qty: 4 }] });
            EQ('B33-3e part received: below what came in refused naming the item and the quantity; deliver-to change refused; same qty is fine', [E(function () { POC({ lines: ln(3, 850) }); }), E(function () { POC({ to: 'LOC-Y2' }); }), String(PO().Status)].join(','), 'POGOT|TC-TUBE-3,POGOT|deliver to,Part received');
            POC({ lines: ln(4, 850) }, 'ordered 4 only'); EQ('B33-3f cut to what came in: PO becomes Received', String(PO().Status), 'Received');
            POC({ lines: ln(12, 850) }, 'ordered 12 after all'); EQ('B33-3g raised above what came in: back to Part received, received stays 4', [String(PO().Status), oB10Got_(db, P1)['TC-TUBE-3']].join('|'), 'Part received|4');
            rc(); var bl = officeBillSave(tA, { nonce: nn(), sup: 'SUP-0331', inv: 'INV-B33-1', date: D, amt: 1000, vat: 0, po: P1 });
            EQ('B33-3h a supplier bill is on the PO: supplier change refused naming the bill; other fields still correct', [E(function () { POC({ sup: 'SUP-0332' }); }), POC({ notes: 'deliver Monday' }).rev].join(','), 'POBILLSUP|' + bl.id + ',' + (num(PO().Rev)));
            EQ('B33-3i nothing changed / stale / no reason / unknown supplier / cancelled PO refused', [E(function () { POC({ notes: 'deliver Monday' }); }), E(function () { rc(); officePoCorrect(tH, P1, 1, { notes: 'zz yy' }, 'a good reason'); }), E(function () { POC({ notes: 'q q q' }, ''); }), E(function () { POC({ sup: 'SUP-9999' }); }),
              (function () { var k = PO().Status; db.update('POs', PO(), { Status: 'Cancelled' }); var e = E(function () { POC({ notes: 'w w w' }); }); db.update('POs', PO(), { Status: k }); return e; })()].join(','), 'NOTHING,STALE,BADINPUT|reason,BADINPUT|supplier,POSTATE|Cancelled');
          });
          // B33-4 vendor bill + B33-5 supplier payment
          var B1, PV1, BD;
          T2(function () {
            var BS = function (x) { rc(); return officeBillSave(tA, Object.assign({ nonce: nn(), sup: 'SUP-0331', inv: 'INV-B33-' + (++N), date: D, amt: 1000, vat: 150 }, x)); };
            B1 = BS({}).id; var Bi = function (id) { return find(db.rows('Bills'), 'BillID', id || B1); }, BC = function (d, why, id) { rc(); return officeBillCorrect(tH, id || B1, oAcBillEv_(Bi(id)), d, why === undefined ? 'vendor invoice differs' : why); };
            var c1 = BC({ amt: 1200, vat: 180, inv: 'INV-B33-FIX', due: '2026-12-20', notes: 'corrected' }, 'typed 1000 instead of 1200');
            EQ('B33-4a unpaid bill corrected: amount, VAT, vendor invoice no, due date, note; Rev 1; unpaid; Log before -> after + reason', [num(Bi().Amount), num(Bi().VAT), oUncell_(Bi().SupplierInvNo), oDay_(Bi().DueDate), num(Bi().Rev), String(Bi().Status), c1.tot, c1.over, logL('Correct bill', B1).length, /Amount: 1000 → 1200/.test(logL('Correct bill', B1)[0] || '')].join('|'), [1200, 180, 'INV-B33-FIX', '2026-12-20', 1, 'Unpaid', 1380, 0, 1, true].join('|'));
            rc(); PV1 = officePaySave(tA, { nonce: nn(), mode: 'bills', sup: 'SUP-0331', date: '2026-11-19', method: 'Cash', amt: 1000, alloc: [{ no: B1, amt: 1000 }] }).id;
            var c2 = BC({ amt: 800, vat: 0 }, 'bill was 800 not 1380');
            EQ('B33-4b cut below what was paid: Paid + overpaid by 200 (never blocked), the payment + allocation untouched', [String(Bi().Status), c2.over, c2.paid, R2(allocSum_(db, 'Bill', B1))].join('|'), 'Paid|200|1000|1000');
            BC({ amt: 5000, vat: 0 }, 'raised again'); EQ('B33-4c raised again: Part paid, owes the rest', [String(Bi().Status), R2(5000 - 1000)].join('|'), 'Part paid|4000');
            var B2 = BS({}).id, dup = E(function () { BC({ inv: 'INV-B33-FIX' }, undefined, B2); });
            EQ('B33-4d the same vendor invoice no twice refused; supplier change refused once money is allocated; changed where nothing is allocated; bad / nothing / stale / cancelled refused',
              [dup, E(function () { BC({ sup: 'SUP-0332' }); }), BC({ sup: 'SUP-0332' }, undefined, B2).id === B2 && String(Bi(B2).SupID), E(function () { BC({ amt: 0 }); }), E(function () { BC({ notes: 'zzz' }, ''); }), E(function () { rc(); officeBillCorrect(tH, B1, 1, { notes: 'q q' }, 'a good reason'); }),
                (function () { db.update('Bills', Bi(B2), { Status: 'Cancelled' }); return E(function () { BC({ notes: 'w w w' }, undefined, B2); }); })()].join(','), 'DUP|' + B1 + ',BILLSUP|paid,SUP-0332,BADINPUT|amount,BADINPUT|reason,STALE,BILLSTATE|Cancelled');
            EQ('B33-4e link to a job / PO moves with the correction', [BC({ job: JB, po: P1 }, 'booked on the wrong job').job, oUncell_(Bi().JobNo), oUncell_(Bi().PONo)].join('|'), JB + '|' + JB + '|' + P1);
            // B33-5 supplier payment
            var PC = function (d, why, id) { rc(); var p = find(db.rows('Payments'), 'PayID', id || PV1); return officePvCorrect(tH, id || PV1, oB33PvEv_(p), d, why === undefined ? 'paid by transfer' : why); };
            var c3 = PC({ method: 'Bank transfer', ref: 'TT-33', bank: 'BRAC', date: '2026-11-20', notes: 'wired' }, 'paid by transfer not cash'), p1 = find(db.rows('Payments'), 'PayID', PV1);
            EQ('B33-5a payment corrected: method, ref, bank, date, note; Rev 1; allocation untouched; Log', [p1.Method, oUncell_(p1.RefNo), oUncell_(p1.Bank), oDay_(p1.PayDate), num(p1.Rev), allocSum_(db, 'Bill', B1), logL('Correct payment', PV1).length, c3.free].join('|'), 'Bank transfer|TT-33|BRAC|2026-11-20|1|1000|1|0');
            EQ('B33-5b amount below what is allocated refused (names the sum); raised is fine; cheque needs its number', [E(function () { PC({ amt: 500 }); }), PC({ amt: 1200 }).id, E(function () { PC({ method: 'Cheque', ref: '' }); }), PC({ method: 'Cheque', ref: 'CHQ-9' }).id && find(db.rows('Payments'), 'PayID', PV1).ChequeStatus].join(','), 'PVALLOC|1000,' + PV1 + ',BADINPUT|reference no.,Pending');
            rc(); BD = officePaySave(tA, { nonce: nn(), mode: 'direct', sup: 'SUP-0331', date: '2026-11-19', method: 'Cash', amt: 300, notes: 'direct B33', inv: 'INV-B33-D' }); var pd = BD.id;
            EQ('B33-5c a direct payment: other fields correct, the amount stays (cancel + record again) and its bill is locked from an amount change', [PC({ ref: 'X1', notes: 'cash note' }, undefined, pd).id === pd, E(function () { PC({ amt: 400 }, undefined, pd); }), E(function () { BC({ amt: 500 }, undefined, BD.bill); })].join(','), 'true,PVDIRECT|' + BD.bill + ',BILLDIRECT|' + pd);
            EQ('B33-5d a cancelled payment / unknown / stale refused', [E(function () { rc(); officePvCorrect(tH, PV1, 1, { notes: 'q q' }, 'a good reason'); }), E(function () { rc(); officePvCorrect(tH, 'CAE/PV/2026/9999', 1, { notes: 'x x x' }, 'a good reason'); })].join(','), 'STALE,NOTFOUND');
          });
          // B33-6 expense
          T2(function () {
            rc(); var ex = officeExpSave(tA, { nonce: nn(), date: '2026-11-17', cat: 'Transport', payee: 'Truck owner', amt: 1150, vat: 150, method: 'Bank transfer', ref: 'TT-1', job: JA, notes: 'B33 lorry' }).id;
            var Ex = function () { return find(db.rows('Expenses'), 'ExpID', ex); }, EC = function (d, why) { rc(); return officeExpCorrect(tH, ex, oB17Ev_(Ex()), d, why === undefined ? 'receipt says 1380' : why); };
            var c1 = EC({ amt: 1380, vat: 180, cat: 'Fuel', payee: 'Truck owner 2', method: 'Cash', ref: '', date: '2026-11-16', job: '', notes: 'corrected' }, 'receipt says 1380 incl. VAT 180');
            EQ('B33-6a expense corrected: total, VAT, category, payee, method, date, job (Office), note; Rev 1; Confirmed; Log before -> after + reason',
              [num(Ex().Amount), num(Ex().VAT), oUncell_(Ex().Category), oUncell_(Ex().Payee), oUncell_(Ex().Method), oDay_(Ex().ExpDate), oUncell_(Ex().JobNo) || 'Office', num(Ex().Rev), oB17St_(Ex()), logL('Correct expense', ex).length, /total: 1150 \(VAT 150\) → 1380 \(VAT 180\)/.test(logL('Correct expense', ex)[0] || '')].join('|'),
              [1200, 180, 'Fuel', 'Truck owner 2', 'Cash', '2026-11-16', 'Office', 1, 'Confirmed', 1, true].join('|'));
            EQ('B33-6b a cheque expense needs its number; bad category / VAT above total / future date / nothing / stale refused', [E(function () { EC({ method: 'Cheque', ref: '' }); }), E(function () { EC({ cat: 'Nope' }); }), E(function () { EC({ vat: 99999 }); }), E(function () { EC({ date: '2999-01-01' }); }), E(function () { EC({ notes: 'corrected' }); }), E(function () { rc(); officeExpCorrect(tH, ex, 1, { notes: 'q q' }, 'a good reason'); })].join(','),
              'BADINPUT|reference no.,BADINPUT|category,BADINPUT|VAT,BADINPUT|date,NOTHING,STALE');
            EQ('B33-6c a cancelled expense refused', (function () { db.update('Expenses', Ex(), { Status: 'Cancelled' }); var e = E(function () { EC({ notes: 'w w w' }); }); db.update('Expenses', Ex(), { Status: 'Confirmed' }); return e; })(), 'EXPSTATE|Cancelled');
          });
          // B33-7 stock-in: the stock moves are re-posted for the difference
          T2(function () {
            rc(); var g = officeStockIn(tD, { for: 'Own stock', nonce: nn(), date: '2026-11-18', item: 'RM-B33', qty: 100, unit: 'kg', loc: 'LOC-YARD', cost: 50, ref: 'B33-IN' }).no;
            var G = function () { return find(db.rows('StockIns'), 'GRNNo', g); }, GC = function (d, why) { rc(); return officeStockInCorrect(tH, g, oB33GrnEv_(G()), d, why === undefined ? 'weighbridge slip says 120' : why); };
            var c1 = GC({ qty: 120, ref: 'B33-IN-2', cost: 55 }, 'weighbridge slip says 120 kg');
            EQ('B33-7a quantity up 100 -> 120: only the difference is moved in; stock 120; amount follows the qty; Rev 1; Log before -> after + reason',
              [at('RM-B33', 'LOC-YARD'), num(G().Qty), num(G().Amount), num(G().Rev), oUncell_(G().Ref), c1.moved, db.rows('StockMoves').filter(function (v) { return v.RefNo === g && v.RefType === 'GRN-Correct'; }).length, logL('Correct stock-in', g).length, /Qty: 100 → 120/.test(logL('Correct stock-in', g)[0] || '')].join('|'), [120, 120, 6600, 1, 'B33-IN-2', 1, 1, 1, true].join('|'));
            GC({ qty: 90 }, 'only 90 came'); EQ('B33-7b quantity down 120 -> 90: 30 moved back out to the supplier place; stock 90', [at('RM-B33', 'LOC-YARD'), num(G().Qty), num(G().Rev)].join('|'), '90|90|2');
            oB8Moves_(db, 'B33-USE', 'Test', new Date(2026, 10, 19), [['RM-B33', 70, 'LOC-YARD', 'LOC-LOST']]);
            EQ('B33-7c below what is still there refused (USED names the item and place); nothing moved', [E(function () { GC({ qty: 10 }); }), at('RM-B33', 'LOC-YARD')].join('|'), 'USED|RM-B33 at LOC-YARD|20');
            oB8Moves_(db, 'B33-USE2', 'Test', new Date(2026, 10, 19), [['RM-B33', 70, 'LOC-LOST', 'LOC-YARD']]);
            GC({ item: 'RM-B33B', qty: 90 }, 'wrong item booked'); EQ('B33-7d another item: the old item moved out, the new one in', [at('RM-B33', 'LOC-YARD'), at('RM-B33B', 'LOC-YARD'), String(G().ItemCode)].join('|'), '0|90|RM-B33B');
            EQ('B33-7e unknown item / location / unit / no reason / stale / nothing refused', [E(function () { GC({ item: 'NOPE' }); }), E(function () { GC({ loc: 'LOC-NOPE' }); }), E(function () { GC({ unit: 'bag' }); }), E(function () { GC({ qty: 91 }, ''); }), E(function () { rc(); officeStockInCorrect(tH, g, 1, { qty: 91 }, 'a good reason'); }), E(function () { GC({ ref: 'B33-IN-2' }); })].join(','), 'BADINPUT|item,BADINPUT|location,BADINPUT|unit,BADINPUT|reason,STALE,NOTHING');
            // a cancel after a correction takes the whole net out (not the first posting)
            rc(); officeStockInCancel(tH, g, 'cancelled after a correction'); EQ('B33-7f cancelling a corrected stock-in takes out what it holds now (item B, 90), not the first posting', [at('RM-B33', 'LOC-YARD'), at('RM-B33B', 'LOC-YARD'), String(G().Status)].join('|'), '0|0|Cancelled');
            EQ('B33-7g a cancelled stock-in cannot be corrected', E(function () { GC({ qty: 5 }); }), 'STATE|Cancelled');
          });
          // B33-8 the sweep: every posted document type has its Correct action, or a named gap; challan check
          T2(function () {
            rc(); var sw = officeSweep(tH), cm = { officeQuoteCancel: 'Quote (accepted)', officeContractCancel: 'Contract / order', officeInvCancel: 'Invoice', officeRcCancel: 'Receipt', officeRfCancel: 'Refund', officeNoteCancel: 'Credit / debit note', officePoCancel: 'Purchase order', officeBillCancel: 'Vendor bill', officePayCancel: 'Supplier payment', officeExpCancel: 'Expense', officeStockInCancel: 'Stock-in (GRN)', officeChallanCancel: 'Challan', officeProdCancel: 'Production', officeRepairCancel: 'Repair', officeScrapSaleCancel: 'Scrap sale', officeRfqCancel: 'RFQ', officeFaCancel: 'Fixed asset' };
            var cancels = OFFICE_WEB_API_.filter(function (f) { return /Cancel$/.test(f) && f !== 'officeJobCancel'; });
            EQ('B33-8a every cancel on the web list has a row in the sweep (a new cancel without a Correct decision fails here)', cancels.filter(function (f) { return !cm[f] || !sw.some(function (r) { return r.t === cm[f]; }); }).join() || 'none', 'none');
            EQ('B33-8b every row names its Correct action on the web list, or is a named gap with its route; the gaps are exactly the documented ones', [sw.filter(function (r) { return !r.gap && (!r.fn || OFFICE_WEB_API_.indexOf(r.fn) < 0 || typeof OFFICE_G_[r.fn] !== 'function'); }).map(function (r) { return r.t; }).join() || 'ok', sw.filter(function (r) { return !r.how; }).length, sw.filter(function (r) { return r.gap; }).map(function (r) { return r.t; }).join()].join('|'), 'ok|0|Production,Repair,Scrap sale,RFQ,Fixed asset');
            EQ('B33-8c the challan: Reopen for editing is the correction (on the list, in the sweep); a Draft challan is not reopened', [OFFICE_WEB_API_.indexOf('officeChallanReopen') >= 0, sw.filter(function (r) { return r.t === 'Challan'; })[0].fn].join('|'), 'true|officeChallanReopen');
          });
          // B33-9 the new calls are on the web list and gated
          T2(function () {
            var L = ['officeQuoteCorrect', 'officePoCorrect', 'officeBillCorrect', 'officeExpCorrect', 'officeStockInCorrect', 'officePvCorrect', 'officeSweep'];
            EQ('B33-9 every new call is on the web list and starts with officeGate_', L.filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_\(token/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all', 'all');
          });
          // B33-10 (live-run finding): the move type the stock-in correction posts is allowed in the strict StockMoves.RefType dropdown by the B33 upgrade
          T2(function () {
            var up = String(oB33Up_), sc = String((OFFICE_G_.officeStockInCorrect && OFFICE_G_.officeStockInCorrect.officeRaw_) || officeStockInCorrect);
            EQ('B33-10 officeStockInCorrect posts RefType GRN-Correct and runs oB33Up_ first; oB33Up_ allows GRN-Correct in StockMoves.RefType through ensureAllowed_ (guarded for the harness)', [/GRN-Correct/.test(sc), sc.search(/oB33Up_\(db(, true)?\)/) > 0 && sc.search(/oB33Up_\(db(, true)?\)/) < sc.indexOf('oB8Moves_'), /ensureAllowed_\(db, 'StockMoves', 'RefType', \['GRN-Correct'\]\)/.test(up), /db\.ss && typeof ensureAllowed_/.test(up)].join('|'), 'true|true|true|true');
          });
        } catch (e) { eq('B33 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
