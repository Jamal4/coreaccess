        // ---- Batch 4 (29 Nov, harness only): B4-1 engine VAT modes, B4-2 quote editor VAT / cash, B4-3 contract (Verbal, no VAT, cash, VAT lock), B4-4 cash receipt, B4-5 PDFs
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b4s@t.com', 'b4a@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tS4 = add(em[0], { SC: 2, PS: 1 }), tA4 = add(em[1], { AC: 2 }), N4 = 0, nn = function () { return 'bfournonce' + (100000000000 + (++N4)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var Q = function (no) { var r = db.rows('Quotes').filter(function (x) { return String(x.QuoteNo) === no; }); return Object.assign({}, r[r.length - 1]); }, txt = function (sp) { return JSON.stringify(sp.blocks); }; // Q = a copy: the values now
          // B4-1 engine: 10 x 1150 = 11,500 gross; included -> VAT 1,500, total 11,500; none -> total 11,500, VAT 0; on top -> 13,225
          oB4Col_(db, 'Quotes', 'VATIncl'); oB4Col_(db, 'Quotes', 'CashOK');
          db.insert('Quotes', [{ QuoteNo: 'CAE/Q/2026/4961', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Accepted', QuoteDate: new Date(2026, 10, 20), VATPct: 0.15, VATIncl: 'Yes', AdvancePct: 0 },
            { QuoteNo: 'CAE/Q/2026/4962', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Accepted', QuoteDate: new Date(2026, 10, 20), VATPct: 0, CashOK: 'Yes', AdvancePct: 0 }]);
          db.insert('QuoteLines', ['4961', '4962'].map(function (n) { return { LineID: 'QL-B4-' + n, QuoteNo: 'CAE/Q/2026/' + n, LineNo: 1, ItemCode: '', Description: 'B4 goods', Unit: 'pc', Qty: 10, Rate: 1150, Billing: 'One-off', Optional: 'No', Selected: 'Yes' }; }));
          var t1 = quoteTotals(db, 'CAE/Q/2026/4961'), t2 = quoteTotals(db, 'CAE/Q/2026/4962');
          db.insert('Jobs', [{ JobNo: 'CAE/J/2026/4961', QuoteNo: 'CAE/Q/2026/4961', CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Sale', Status: 'Mobilising' }]);
          var hadCol = db.headers('Invoices').indexOf('VATIncl') >= 0, mi = makeInvoice_(db, must(db, 'Jobs', 'JobNo', 'CAE/J/2026/4961'), 'Sale', '21-Nov-2026', null, null, [{ ItemCode: '', Description: 'B4 goods', Unit: 'pc', Qty: 10, Months: '', Rate: 1150 }]);
          var iv = must(db, 'Invoices', 'InvNo', mi.no);
          EQ('B4-1 engine: VAT included = in the price (1,500 of 11,500), no VAT = 0; an included-VAT job invoice carries VATIncl (column made) and totals the price; payment methods in = + Cash',
            [t1.subtotal, t1.vat, t1.total, t1.incl, t2.vat, t2.total, hadCol, iv.VATIncl, mi.total, invTotal(db, mi.no), vatOf_(11500, 0.15, false), grossOf_(11500, 0.15, false), payMethodsFor_('In').join('/'), PAY_METHODS.indexOf('Cash')].join('|'),
            '11500|1500|11500|true|0|11500|false|Yes|11500|11500|1725|13225|Bank transfer/Cheque/Pay order/Cash|-1');
          // B4-2 quote editor
          rc(); var F0 = officeQuoteForm(tS4, ''), s1 = officeQuoteSave(tS4, base({ prep: '', subject: 'B4 incl', vat: 'incl', cash: true })), q1 = Q(s1.no), F1 = officeQuoteForm(tS4, s1.no).quote;
          rc(); var s2 = officeQuoteSave(tS4, base({ prep: '', no: s1.no, ev: F1.ev, subject: 'B4 incl', vat: 'none', cash: true })), q2 = Q(s1.no), F2 = officeQuoteForm(tS4, s1.no).quote;
          rc(); var s3 = officeQuoteSave(tS4, base({ prep: '', no: s1.no, ev: F2.ev, subject: 'B4 incl', vat: 'none', cash: true }));
          rc(); var s4 = officeQuoteSave(tS4, base({ prep: '', no: s1.no, ev: F2.ev, subject: 'B4 incl', vat: 'add', cash: false })), q4 = Q(s1.no);
          rc(); var bad = [E(function () { officeQuoteSave(tS4, base({ prep: '', subject: 'x', vat: 'half' })); }), E(function () { officeQuoteSave(tS4, base({ prep: '', subject: 'x', cash: 'yes' })); })];
                    EQ('B4-2 quote editor: new quote default + VAT / cash saved (incl -> VATIncl Yes, rate kept); form shows them; none -> VATPct 0; same again = no change; back to + VAT = company rate; bad input refused',
            [F0.set.vatStd, q1.VATPct, q1.VATIncl, q1.CashOK, F1.vat, F1.cash, s2.changed, q2.VATPct, q2.VATIncl, F2.vat, s3.changed, s4.changed, q4.VATPct, q4.VATIncl, q4.CashOK, bad.join(',')].join('|'),
            '15|0.15|Yes|Yes|incl|true|true|0||none|false|true|0.15|||BADINPUT|VAT,BADINPUT|cash');
          // B4-3 contract: Verbal order, no VAT + cash chosen on the contract -> quote updated, value without VAT; VAT locked once a PI is made
          rc(); var s5 = officeQuoteSave(tS4, base({ prep: '', subject: 'B4 aziz', type: 'Sale', lines: [{ code: '', desc: 'Pipe scaffold', qty: 2, unit: 'pc', rate: 5000 }] })), L5 = officeContractList(tS4), f5 = L5.free.filter(function (x) { return x.no === s5.no; })[0];
          rc(); var mk = officeContractMake(tS4, { quote: s5.no, qv: f5.qv, kind: 'Verbal', no: '', date: '2026-11-20', adv: 0, pm: '', vat: 'none', cash: true }), J5 = must(db, 'Jobs', 'JobNo', mk.job), q5 = Q(s5.no), G5 = officeContractGet(tS4, mk.job);
          db.insert('Proformas', [{ PINo: 'CAE/PI/2026/4961', QuoteNo: s5.no, CustID: 'CUST-0001', Amount: 100, Status: 'Draft' }]);
          rc(); var lk = E(function () { officeContractSave(tS4, { job: mk.job, ev: G5.ev, kind: 'Verbal', no: '', date: '2026-11-20', pm: '', status: G5.status, notes: '', adv: 0, sdAmount: '', sdCheque: '', sdStatus: 'None', vat: 'add', cash: true }); });
          rc(); var ok5 = officeContractSave(tS4, { job: mk.job, ev: G5.ev, kind: 'Verbal', no: '', date: '2026-11-20', pm: '', status: G5.status, notes: '', adv: 0, sdAmount: '', sdCheque: '', sdStatus: 'None', vat: 'none', cash: false });
          EQ('B4-3 contract: picker carries VAT / cash; Verbal order; no VAT + cash written on the quote; value = no VAT; view shows them; a VAT change after a PI = VATLOCK; cash alone still saves',
            [f5.vat, f5.cash, J5.OrderKind, q5.VATPct, q5.CashOK, q5.Status, J5.ContractValue, G5.vat, G5.cash, G5.kind, lk, ok5.ok, Q(s5.no).CashOK].join('|'), 'add|false|Verbal|0|Yes|Accepted|10000|none|true|Verbal|VATLOCK|PI|true|');
          // B4-4 cash receipt: no ref needed, no cheque status
          rc(); var r6 = officeRcSave(tA4, { nonce: nn(), cust: 'CUST-0001', date: '2026-11-20', method: 'Cash', ref: '', bank: '', amt: 500, auto: false }), p6 = must(db, 'Payments', 'PayID', r6.id);
          EQ('B4-4 cash receipt accepted (no ref, status NA); list offers Cash', [p6.Method, p6.ChequeStatus, officeArList(tA4).methods.indexOf('Cash') >= 0].join('|'), 'Cash|NA|true');
          // B4-5 PDFs
          var pq1 = txt(PDF_SPECS.Quote(db, 'CAE/Q/2026/4961')), pq2 = txt(PDF_SPECS.Quote(db, 'CAE/Q/2026/4962')), pi = txt(specInvoice(db, mi.no)), pr = txt(specReceipt(db, r6.id));
          EQ('B4-5 PDFs: included-VAT quote / invoice print the VAT inside the price; no-VAT quote prints no VAT + cash terms; cash receipt says cash, no "we do not accept cash"',
            [/Prices include VAT @ 15%/.test(pq1), /of which VAT @ 15%/.test(pq1) && /"Total incl. VAT","11,500.00"/.test(pq1) && /VAT is included in the prices/.test(pq1), /No VAT is charged\./.test(pq2), /"VAT","Not applicable"/.test(pq2), /We do not accept cash/.test(pq2), /Cash is accepted against our official money receipt/.test(pq2) || !/accept cash/.test(pq2),
              /of which VAT @ 15%/.test(pi), /"1,500\.00"/.test(pi), /Received in cash/.test(pr), /We do not accept cash/.test(pr)].join('|'), 'true|true|true|true|false|true|true|true|true|false');
        } catch (e) { eq('B4 block threw after ' + LAST, String(e && e.stack || e).slice(0, 300), ''); } })();
