        // ---- B37 (15 Dec, harness only): a per-line Size text (QuoteLines.SizeText) on aluminium / tower set lines: column added with no data loss, saved by oQeArgs_, returned by the quote load, preferred by oQeSizeOf_ (editor, quote view, PDF); other lines unchanged; Daily / Weekly lines still never auto-billed.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b37h@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C = 'CUST-0371', S = 'SITE-0371', RLS = '1.0 m'; // B37-FRM's Size (a non-tower aluminium part)
          db.insert('Customers', [{ CustID: C, Name: 'B37 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S, CustID: C, Project: 'B37 site', Address: 'x' }]);
          db.insert('Items', [{ ItemCode: 'B37-TWR', Name: 'Alu tower single width', Category: 'Aluminium mobile', Size: 'Set on quotation', Unit: 'set', IsSet: 'Yes', ForHire: 'Yes', ForSale: 'No', HireRateMonth: 100, Status: 'Active' },
            { ItemCode: 'B37-FRM', Name: 'Alu frame part', Category: 'Aluminium mobile', Size: '1.0 m', Unit: 'pc', IsSet: 'No', ForHire: 'Yes', ForSale: 'No', Status: 'Active' }]);
          var base = function (type, lines) { return { type: type, cust: C, site: S, date: '2026-11-18', valid: '2026-12-18', adv: 50, lines: lines }; };
          var rowsOf = function (no) { return db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) === String(no); }).sort(function (a, b) { return num(a.LineNo) - num(b.LineNo); }); };
          var old = JSON.stringify(db.rows('QuoteLines').map(function (l) { return [l.LineID, l.QuoteNo, l.Description, l.Qty, l.Rate]; }));
          EQ('B37-1 before the first typed size the column does not exist', db.headers('QuoteLines').indexOf('SizeText') >= 0, false);
          rc(); var r0 = officeQuoteSave(tH, base('Rental', [{ code: 'B37-TWR', desc: 'Alu tower single width', qty: 1, unit: 'set / month', rate: 100 }]));
          EQ('B37-2 a save with no size adds no column and the tower line shows an empty Size (not "Set on quotation")', [db.headers('QuoteLines').indexOf('SizeText') >= 0, officeQuoteForm(tH, r0.no).quote.lines[0].size === ''].join(), 'false,true');
          var L = [{ code: 'B37-TWR', desc: 'Alu tower single width', size: '6 m', qty: 2, unit: 'set / month', rate: 100 }, { code: 'B37-FRM', desc: 'Alu frame part', size: 'typed', qty: 10, unit: 'pc / month', rate: 5 },
            { code: 'B37-TWR', desc: 'Alu tower double width', size: '9.5 m', qty: 1, unit: 'set / week', rate: 400 }, { desc: 'Free text', size: 'x', qty: 1, unit: 'trip', rate: 1 }];
          rc(); var r = officeQuoteSave(tH, base('Rental', L)), ql = rowsOf(r.no);
          EQ('B37-3 the column is added at the end; tower lines keep their size, other lines ignore a sent size', [db.headers('QuoteLines').slice(-1)[0], ql.map(function (l) { return String(l.SizeText == null ? '' : l.SizeText); }).join('|')].join(' '), 'SizeText 6 m||9.5 m|');
          EQ('B37-4 no data lost: every line of every other quote is as it was', JSON.stringify(db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) !== String(r.no) && String(l.QuoteNo) !== String(r0.no); }).map(function (l) { return [l.LineID, l.QuoteNo, l.Description, l.Qty, l.Rate]; })) === JSON.stringify(JSON.parse(old)), true);
          var f = officeQuoteForm(tH, r.no);
          EQ('B37-5 the editor load returns the typed size; other lines still the item Size; the weekly unit comes back', f.quote.lines.map(function (l) { return l.size; }).join('|') + '#' + f.quote.lines[2].unit, '6 m|' + RLS + '|9.5 m|#set / week');
          EQ('B37-6 the quote view shows it', officeQuoteGet(tH, r.no).lines.map(function (l) { return l.size; }).join('|'), '6 m|' + RLS + '|9.5 m|');
          var sp = PDF_SPECS.Quote(db, r.no); sp = oQePdfGrid_(db, r.no, sp); var g = sp.blocks.filter(function (b) { return b.t === 'grid' && b.cols && b.cols[2] && b.cols[2].h === 'Size'; })[0];
          EQ('B37-7 the PDF Size column shows it (a line with no size: dash)', g.rows.map(function (x) { return x[2]; }).join('|'), '6 m|' + (RLS || '—') + '|9.5 m|—');
          rc(); EQ('B37-8 more than 40 characters refused', E(function () { officeQuoteSave(tH, Object.assign(base('Rental', [{ code: 'B37-TWR', desc: 'T', size: new Array(42).join('x'), qty: 1, unit: 'set / month', rate: 1 }]), { no: r.no, ev: f.quote.ev })); }), 'BADINPUT|line 1 size');
          rc(); var d2 = base('Rental', f.quote.lines.map(function (l) { return { code: l.code, desc: l.desc, size: l.code === 'B37-TWR' ? l.size : '', qty: l.qty, unit: l.unit, rate: l.rate }; })); d2.no = r.no; d2.ev = f.quote.ev; d2.lines[0].size = '7.25 m';
          var r2 = officeQuoteSave(tH, d2), f2 = officeQuoteForm(tH, r.no);
          EQ('B37-9 an edit changes it (ev moves); the other tower line keeps its size', f2.quote.lines.map(function (l) { return l.size; }).join('|') + '#' + (f2.quote.ev !== f.quote.ev), '7.25 m|' + RLS + '|9.5 m|#true');
          rc(); var d3 = JSON.parse(JSON.stringify(d2)); d3.ev = f2.quote.ev; d3.lines[0].size = ''; d3.lines[2].size = '';
          officeQuoteSave(tH, d3); EQ('B37-10 cleared = empty again', officeQuoteForm(tH, r.no).quote.lines.map(function (l) { return l.size; }).join('|'), '|' + RLS + '||');
          EQ('B37-11 Daily / Weekly lines are never auto-billed: the weekly tower line is not a one-off charge', oneOffLines_(db, must(db, 'Quotes', 'QuoteNo', r.no), { HireBasis: 'Item' }).map(function (l) { return l.Description; }).join(','), 'Free text');
          EQ('B37-12 the weekly tower line keeps Billing Weekly and no months', rowsOf(r.no).filter(function (l) { return l.Billing === 'Weekly'; }).map(function (l) { return String(l.Unit) + ':' + String(l.Months || ''); }).join(), 'set:');
          EQ('B37-13 oQeSizeOf_: typed size first; a tower with none is empty; another item uses its Size', [oQeSizeOf_({ ItemCode: 'B37-TWR', SizeText: '5 m' }, { 'B37-TWR': must(db, 'Items', 'ItemCode', 'B37-TWR') }), oQeSizeOf_({ ItemCode: 'B37-TWR' }, { 'B37-TWR': must(db, 'Items', 'ItemCode', 'B37-TWR') }), oQeSizeOf_({ ItemCode: 'B37-FRM' }, { 'B37-FRM': must(db, 'Items', 'ItemCode', 'B37-FRM') })].join('|'), '5 m||1.0 m');
          EQ('B37-14 upgrade is safe to repeat', [oSzUp_(db), db.headers('QuoteLines').filter(function (h) { return h === 'SizeText'; }).length].join(), 'false,1');
        } catch (e) { eq('B37 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
