        // ---- B43 (23 Dec, harness only): tube lines keep diameter / thickness / length in SizeText (not in the name); invoice lines carry it; kg always in the Unit list.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b43h@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var C = 'CUST-0431', S = 'SITE-0431';
          db.insert('Customers', [{ CustID: C, Name: 'B43 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S, CustID: C, Project: 'B43 site', Address: 'x' }]);
          db.insert('Items', [{ ItemCode: 'B43-TUBE', Name: 'MS tube', Category: 'Tube & coupler', Size: '3000 mm', Unit: 'pc', IsSet: 'No', ForHire: 'Yes', ForSale: 'Yes', SalePrice: 100, Status: 'Active' }]);
          var SZ = 'Ø48.3 × 3.2 × 3000 mm', NM = 'MS tube', ST = 'Ø48.3×3.2mm×3.0m';
          rc(); var r = officeQuoteSave(tH, { type: 'Sale', cust: C, site: S, date: '2026-11-18', valid: '2026-12-18', adv: 50, lines: [{ code: 'B43-TUBE', desc: NM, size: SZ, qty: 5, unit: 'kg', rate: 100 }] });
          EQ('B43-1 the tube size is saved and returned; kg accepted', [officeQuoteForm(tH, r.no).quote.lines[0].size, officeQuoteForm(tH, r.no).quote.lines[0].desc, officeQuoteForm(tH, r.no).quote.lines[0].unit].join('|'), ST + '|' + NM + '|kg');
          var sp = oQePdfGrid_(db, r.no, PDF_SPECS.Quote(db, r.no)), g = sp.blocks.filter(function (x) { return x.t === 'grid' && x.cols && x.cols[2] && x.cols[2].h === 'Size'; })[0];
          EQ('B43-2 the PDF shows the size in Size, not in the name', g.rows[0].slice(1, 3).join('|'), NM + '|' + ST);
          var ql = db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) === String(r.no); })[0];
          EQ('B43-3 an invoice line carries the tube size; other lines are unchanged', [lineDesc_(ql), lineDesc_({ Description: 'A', SizeText: '6 m' }), lineDesc_({ Description: 'B' })].join('|'), NM + ' · ' + ST + '|A · 6 m|B');
          var o = { Unit: ['pc'] }; uiFeetFix_(o);
          EQ('B43-4 kg is offered when the Lists column lacks it', o.Unit.indexOf('kg') >= 0, true);
        } catch (e) { eq('B43 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
