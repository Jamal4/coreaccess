        // ---- B42 (18 Dec, harness only): feet units ft / sq ft / cu ft: in the Unit list (next to m³, also when a live Lists column lacks them), saved on a quote line (Sale + Rental), on the quote view / editor / PDF, carried to contract / invoice / challan / PO, an unknown unit still refused, existing rules unchanged.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b42h@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var FT = ['ft', 'sq ft', 'cu ft'], C = 'CUST-0421', S = 'SITE-0421';
          db.insert('Customers', [{ CustID: C, Name: 'B42 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S, CustID: C, Project: 'B42 site', Address: 'x' }]); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', S));
          var UC = function (kind, no) { var sp = PDF_SPECS[kind](db, no); if (kind === 'Quote') sp = oQePdfGrid_(db, no, sp); var o = []; sp.blocks.forEach(function (b) { if (b.t === 'grid' && b.cols) { var k = b.cols.map(function (c) { return c.h; }).indexOf('Unit'); if (k >= 0) b.rows.forEach(function (r) { o.push(r[k]); }); } }); return o.join('|'); };
          var us = uiList_(db, 'Unit'), im = us.indexOf('m³');
          EQ('B42-1 the Unit list has ft, sq ft, cu ft right after m³; the old units are all still there', [us.slice(im, im + 4).join(), ['pc', 'set', 'm', 'm²', 'kg', 'nos', 'tonne', 'man-day'].every(function (x) { return us.indexOf(x) >= 0; }), us.length === 21, oStLs_(db, 'Unit').join() === us.join()].join('|'), 'm³,ft,sq ft,cu ft|true|true|true');
          var o1 = { Unit: ['pc', 'kg', 'ft', 'zz'] }, o2 = { Unit: ['pc', 'kg'] }, o3 = { Unit: ['m³', 'pc'] }; uiFeetFix_(o1); uiFeetFix_(o2); uiFeetFix_(o3);
          EQ('B42-2 a Lists › Unit column without the feet units still offers them: at the end (no m³), after m³ when there is one, never twice', [o1.Unit.join(), o2.Unit.join(), o3.Unit.join()].join(' / '), 'pc,kg,zz,ft,sq ft,cu ft / pc,kg,ft,sq ft,cu ft / m³,ft,sq ft,cu ft,pc,kg');
          var base = function (type, lines) { return { type: type, cust: C, site: S, date: '2026-11-18', valid: '2026-12-18', adv: 50, lines: lines }; };
          var L = [{ desc: 'Flat bar run', qty: 10, unit: 'ft', rate: 50 }, { desc: 'Sheet area', qty: 20, unit: 'sq ft', rate: 8 }, { desc: 'Fill volume', qty: 3, unit: 'cu ft', rate: 120 }];
          var lq = function (no) { return db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) === String(no); }).sort(function (a, b) { return num(a.LineNo) - num(b.LineNo); }); };
          rc(); var rs = officeQuoteSave(tH, base('Sale', L));
          EQ('B42-3 a Sale quote saves all three: unit kept as picked, one-off billing, total = 500 + 160 + 360', [lq(rs.no).map(function (l) { return l.Unit + ':' + l.Billing; }).join('|'), quoteTotals(db, rs.no).subtotal].join('#'), 'ft:One-off|sq ft:One-off|cu ft:One-off#1020');
          rc(); var rr = officeQuoteSave(tH, base('Rental', L.concat([{ desc: 'Hire m', qty: 2, unit: 'm / month', rate: 5 }])));
          EQ('B42-4 a Rental quote saves them too; the monthly rule is unchanged (m / month = Monthly)', lq(rr.no).map(function (l) { return l.Unit + ':' + l.Billing; }).join('|'), 'ft:One-off|sq ft:One-off|cu ft:One-off|m:Monthly');
          EQ('B42-5 the editor load and the quote view show them', [officeQuoteForm(tH, rs.no).quote.lines.map(function (l) { return l.unit; }).join(), officeQuoteGet(tH, rs.no).lines.map(function (l) { return l.unit; }).join()].join('|'), 'ft,sq ft,cu ft|ft,sq ft,cu ft');
          EQ('B42-6 the quote PDF prints the units', UC('Quote', rs.no), 'ft|sq ft|cu ft');
          EQ('B42-7 the rules stay: an unknown unit is refused, and so are the feet with a daily / weekly suffix on a Sale', [['yd', 'sq feet', 'cu. ft', 'ft2', 'FT'].map(function (u) { rc(); return E(function () { officeQuoteSave(tH, base('Sale', [{ desc: 'x', qty: 1, unit: u, rate: 1 }])); }); }).join(), ['ft / day', 'sq ft / week'].map(function (u) { rc(); return E(function () { officeQuoteSave(tH, base('Sale', [{ desc: 'x', qty: 1, unit: u, rate: 1 }])); }); }).join()].join('#'), ['BADINPUT|line 1 unit', 'BADINPUT|line 1 unit', 'BADINPUT|line 1 unit', 'BADINPUT|line 1 unit', 'BADINPUT|line 1 unit'].join() + '#BADINPUT|line 1 unit,BADINPUT|line 1 unit');
          rc(); var rd = officeQuoteSave(tH, base('Rental', [{ desc: 'Daily ft', qty: 1, unit: 'ft / day', rate: 3 }]));
          EQ('B42-8 the daily rule is unchanged: a Rental line "ft / day" saves as ft + Daily (server rule; the editor offers no such variant)', lq(rd.no).map(function (l) { return l.Unit + ':' + l.Billing; }).join('|'), 'ft:Daily');
          // contract + invoice: a quote with the feet lines -> job (contract view) -> quote invoice (lines + PDF)
          var QN = 'CAE/Q/2026/4201', X = { CustID: C, SiteID: S };
          testQuote_(db, QN, 'Sale', [['', 'Flat bar run', 'ft', 10, '', 50], ['', 'Sheet area', 'sq ft', 20, '', 8], ['', 'Fill volume', 'cu ft', 3, '', 120]], X); var JN = quoteToJob(db, QN);
          EQ('B42-9 the contract (job) view shows the units', officeContractGet(tH, JN).lines.map(function (l) { return l.unit; }).join(), 'ft,sq ft,cu ft');
          rc(); var inv = officeInvMake(tH, { nonce: 'b42nonce000000001', job: JN, kind: 'quote', date: '2026-11-20' }).nos[0];
          EQ('B42-10 the invoice lines and the invoice PDF carry them', [db.rows('InvoiceLines').filter(function (l) { return String(l.InvNo) === String(inv); }).map(function (l) { return l.Unit; }).join(), UC('Invoice', inv)].join('#'), 'ft,sq ft,cu ft#ft|sq ft|cu ft');
          var pi = quoteToPI(db, QN, { force: true }); var piNo = typeof pi === 'string' ? pi : (pi && (pi.PINo || pi.no)) || db.rows('Proformas').slice(-1)[0].PINo;
          EQ('B42-11 the proforma still builds (it prints one advance row, no unit column)', E(function () { PDF_SPECS.PI(db, piNo); }), 'ok');
          // items (the unit picker of the item card) and the challan
          db.insert('Items', [{ ItemCode: 'B42-ITM', Name: 'B42 flat bar', Category: 'B42 category', Unit: 'pc', StockTracked: 'Yes', IsSet: 'No', ForSale: 'Yes', ForHire: 'No', Status: 'Active' }]); var IC = find(db.rows('Items'), 'ItemCode', 'B42-ITM'), ic = 'B42-ITM', tY = add('b42y@t.com', { YW: 2 }), unit0 = String(IC.Unit);
          var ED = function (o) { var g = officeStockItem(tY, ic); return Object.assign({ code: ic, ev: g.ev, name: g.name, cat: g.cat, size: g.size, unit: g.unit, kg: g.kg == null ? '' : g.kg, reorder: g.reorder || '', status: g.status, tracked: g.tracked ? 'Yes' : 'No', isSet: g.isSet ? 'Yes' : 'No', forHire: g.forHire ? 'Yes' : 'No', forSale: g.forSale ? 'Yes' : 'No' }, o || {}); };
          var ys = FT.map(function (u) { e5.cdel('OQEW:b42y@t.com'); var r = E(function () { officeItemSave(tY, ED({ unit: u })); }); return r + ':' + String(find(db.rows('Items'), 'ItemCode', ic).Unit); }).join('|');
          EQ('B42-12 the item card accepts each feet unit', ys, 'ok:ft|ok:sq ft|ok:cu ft');
          e5.cdel('OQEW:b42y@t.com'); e5.cdel('OQEW:b42y@t.com'); EQ('B42-13 an unknown unit on the item card is still refused', E(function () { officeItemSave(tY, ED({ unit: 'yd' })); }), 'BADINPUT|unit');
          var chn = 'CAE/CH/2026/4201'; db.insert('Challans', [{ ChallanNo: chn, Kind: 'Delivery', JobNo: JN, FromLoc: 'LOC-YARD', ChallanDate: '2026-11-20', Status: 'Draft' }]); db.insert('ChallanLines', [{ ChallanNo: chn, ItemCode: ic, Qty: 4 }]);
          db.update('Items', find(db.rows('Items'), 'ItemCode', ic), { Unit: 'sq ft' });
          EQ('B42-14 the challan PDF prints the item\'s feet unit', UC('Challan', chn), 'sq ft'); db.update('Items', find(db.rows('Items'), 'ItemCode', ic), { Unit: unit0 });
          // purchase order: lines are checked against the same list (the PO form and the PO PDF)
          var pl = oB10Lines_(db, FT.map(function (u) { return { desc: 'Flat ' + u, unit: u, qty: 2, rate: 5 }; }), true);
          EQ('B42-15 the order lines (PO / RFQ) accept the three units; an unknown one is refused', [pl.map(function (l) { return l.Unit; }).join(), E(function () { oB10Lines_(db, [{ desc: 'x', unit: 'yd', qty: 1, rate: 1 }], true); })].join('|'), 'ft,sq ft,cu ft|BADINPUT|line 1 unit');
          db.insert('Suppliers', [{ SupID: 'SUP-0421', Name: 'B42 Supplier', Status: 'Active' }]); var po = uiSavePO_(db, { SupID: 'SUP-0421', lines: FT.map(function (u) { return { Description: 'Flat ' + u, Unit: u, Qty: 2, Rate: 5 }; }) }).ref;
          EQ('B42-16 the order (PO) is saved with them and its PDF prints them; a unit outside the list is refused by the sheet menu path too', [UC('PO', po), E(function () { uiSavePO_(db, { SupID: 'SUP-0421', lines: [{ Description: 'x', Unit: 'yd', Qty: 1, Rate: 1 }] }); })].join('#'), 'ft|sq ft|cu ft#Line 1: unit "yd" is not in Lists › Unit');
        } catch (e) { eq('B42 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
