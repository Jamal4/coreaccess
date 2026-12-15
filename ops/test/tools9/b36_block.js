        // ---- B36 (15 Dec, harness only): daily rental unit "<unit> / day" on the quote editor = Unit + Billing Daily + Months blank (not billed as monthly, not auto-billed as one-off).
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b36h@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C = 'CUST-0361', S = 'SITE-0361';
          db.insert('Customers', [{ CustID: C, Name: 'B36 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S, CustID: C, Project: 'B36 site', Address: 'x' }]);
          var base = function (type, lines) { return { type: type, cust: C, site: S, date: '2026-11-18', valid: '2026-12-18', adv: 50, lines: lines }; };
          var L = [{ code: 'RL-STD-20', desc: 'Ringlock standard 2.0 m', qty: 10, unit: 'pc / day', rate: 30 }, { desc: 'Hire', qty: 1, unit: 'pc / month', rate: 5 }, { desc: 'Trip', qty: 1, unit: 'trip', rate: 1 }, { desc: 'Weekly hire', qty: 2, unit: 'set / week', rate: 100 }];
          rc(); var r = officeQuoteSave(tH, base('Rental', L)), ql = db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) === String(r.no); }).sort(function (a, b) { return num(a.LineNo) - num(b.LineNo); });
          EQ('B36-1 daily = Unit pc + Daily + months blank; monthly / one-off as before; week = set + Weekly; total = 300 + 5 + 1 + 200', ql.map(function (l) { return [l.Unit, l.Billing, l.Months].join(':'); }).join('|') + '|' + quoteTotals(db, r.no).subtotal, 'pc:Daily:|pc:Monthly:1|trip:One-off:|set:Weekly:|506');
          EQ('B36-2 the editor reads it back as "pc / day"; hire billing sees only the monthly line', [officeQuoteForm(tH, r.no).quote.lines.map(function (l) { return l.unit; }).join(','), ql.filter(function (l) { return num(l.Months) > 0; }).length].join('|'), 'pc / day,pc / month,trip,set / week|1');
          EQ('B36-3 a daily / weekly line is not a one-off charge on the job invoice', oneOffLines_(db, must(db, 'Quotes', 'QuoteNo', r.no), { HireBasis: 'Item' }).map(function (l) { return l.Description; }).join(','), 'Trip');
          rc(); EQ('B36-4 a sale takes no "/ day" unit', E(function () { officeQuoteSave(tH, base('Sale', [{ desc: 'Pipe', qty: 1, unit: 'pc / day', rate: 1 }])); }), 'BADINPUT|line 1 unit');
        } catch (e) { eq('B36 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
