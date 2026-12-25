        // ---- B52 (25 Dec, harness only): unit weight + rate per piece / kg; specification kept with the line.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          EQ('B52-1 per kg = unit kg x rate per piece, old line unchanged', [pcRate_({ RateBy: 'kg', WeightKg: 3.75, Rate: 100 }), pcRate_({ RateBy: 'pc', WeightKg: 3.75, Rate: 100 }), pcRate_({ Rate: 7 })].join(), '375,100,7');
          var d = pdfTestDb_(); var a = oKgUp_(d).length, b = oKgUp_(d).length;
          EQ('B52-15 weights print with 3 decimals', [wtTxt_(3.755), wtTxt_(1937.5), wtTxt_(2)].join(), '3.755,1937.5,2');
          EQ('B52-2 the upgrade adds the columns once', [a > 0, b, d.headers('Items').indexOf('SaleRateKg') >= 0, d.headers('InvoiceLines').indexOf('RateBy') >= 0].join(), 'true,0,true,true');
          EQ('B52-3 an invoice line per kg needs a unit weight', (function () { try { oKgCells_(d, '', 'kg', 'line 1'); return 'ok'; } catch (x) { return String(x.message).split('|')[0]; } })(), 'BADINPUT');
          EQ('B52-4 invoice line weight cells', JSON.stringify(oKgCells_(d, 4.2, 'kg')), '{"WeightKg":4.2,"RateBy":"kg"}');
          EQ('B52-5 standard form', ['2m', '2000 mm', '2000m m', 'Ø48 x 3 mm x 6 mtr', '2.65mm', '1,829mm', '300mm', 'dia 34 mm', '1.2 mm thk', '2 . 5 m', 'L1829 W500', 'Heavy  duty 3m'].map(function (v) { return oKgStd_(v).v; }).join('|'), '2.0m|2.0m|2.0m|Ø48×3.0mm×6.0m|2.65mm|1.829m|0.3m|Ø34|1.2mmthk|2.5m|L1829 W500|Heavy duty 3.0m');
          EQ('B52-6 mistyped sizes are refused', ['2..0m', '2,5m', '2mn', '2000m', '0mm', 'Ø', '2mmm'].filter(function (v) { return !oKgStd_(v).e; }).join(), '');
          EQ('B52-7 good text passes; a bare number needs a unit', [oKgStd_('M16 4-way 90° 6000psi, 3m').e, oKgSpec_('Jack base', 'Ringlock', '30').e !== '', oKgSpec_('MS tube', 'Tube & coupler', '3000').v].join(), ',true,Ø48×3.0m');
          EQ('B52-8 the same size in any spelling is one key', ['3000 mm', 'Ø48x3 m', '3m'].map(function (v) { return oKgKey_('MS tube', 'Tube & coupler', v); }).filter(function (k, i, a) { return a.indexOf(k) === i; }).join(), '48||3000');
          var G = { t: 'grid', cols: [{ h: 'No.', w: 28 }, { h: 'Description', w: 162 }, { h: 'Size', w: 62 }, { h: 'Qty', w: 45 }, { h: 'Unit', w: 38 }, { h: 'Rate (BDT)', w: 62 }, { h: 'Amount (BDT)', w: 85 }], rows: [['1', 'x', 's', '2', 'pc / month', '5', '10'], ['2', 'y', 's', '2', 'pc', '5', '10']] };
          kgGrid_({ blocks: [G] }, G, [{ WeightKg: 1, Qty: 2, RateBy: 'kg' }, { WeightKg: 1, Qty: 2, RateBy: 'pc' }]);
          EQ('B52-8b names: spaces, case, singular / plural are one item', ['Pipes', 'P ipe', 'PIPE'].map(oKgNm_).join() + '|' + [oKgNm_('Brass'), oKgNm_('Glasses'), oKgNm_('Boxes'), oKgNm_('Braces')].join(), 'pipe,pipe,pipe|brass,glass,box,brace');
          (function () { var had = typeof Docs === 'undefined' ? null : Docs, got = null;
            Docs = { Documents: { get: function () { return { body: { content: [{ startIndex: 1, endIndex: 9, paragraph: { elements: [{ textRun: { content: '2.  TERMS\n' } }] } }, { startIndex: 9, endIndex: 40, table: { rows: 2, tableRows: [{ tableCells: [{ content: [{ startIndex: 12, endIndex: 15 }] }] }, { tableCells: [{ content: [{ startIndex: 20, endIndex: 25 }] }] }] } }] } }; }, batchUpdate: function (b) { got = b.requests; } } }; try {
            pinHeads_('x', [0], { texts: ['2.  TERMS'], tables: [0] });
            EQ('B52-11 headings and short tables are kept with what follows', got.map(function (r) { var k = Object.keys(r)[0]; return k === 'updateParagraphStyle' ? 'keep' + r[k].range.startIndex : k; }).join(), 'pinTableHeaderRows,updateTableRowStyle,keep1,keep12');
            } finally { Docs = had || undefined; } })();
          (function () { var ql = quoteLines; quoteLines = function () { return [{ Qty: 10, Rate: 100, Months: 4 }, { Qty: 1, Rate: 500, Months: '' }, { Qty: 2, Rate: 50, Months: 0.5 }]; };
            try { EQ('B52-13 rental = one month of the lines; other types = the subtotal; no lines = still to fill', [qtLineAmt_(null, { QuoteType: 'Rental' }), qtLineAmt_(null, { QuoteType: 'Project' }), (quoteLines = function () { return []; }, qtLineAmt_(null, { QuoteType: 'Project' }))].join('|'), '1,550|4,550|[amount]'); }
            finally { quoteLines = ql; } })();
          (function () { var had = typeof Docs === 'undefined' ? null : Docs, got = null, P = function (a, b, t) { return { startIndex: a, endIndex: b, paragraph: { elements: [{ textRun: { content: t + '\n' } }] } }; };
            Docs = { Documents: { get: function () { return { body: { content: [P(1, 5, 'x'), P(5, 9, '9.  ACCEPTANCE'), { startIndex: 9, endIndex: 20, table: { tableRows: [{ tableCells: [{ content: [{ startIndex: 12, endIndex: 15 }] }] }] } }, P(20, 25, 'Company seal'), P(25, 30, 'return')] } }; }, batchUpdate: function (r) { got = r.requests; } } }; try {
            pinHeads_('x', [], { texts: [], tables: [], from: '9.  ACCEPTANCE' });
            EQ('B52-14 the acceptance section is held together from its heading to the last line', got.filter(function (r) { return r.updateParagraphStyle; }).map(function (r) { return r.updateParagraphStyle.range.startIndex; }).join(), '5,12,20');
            } finally { Docs = had || undefined; } })();
          EQ('B52-9 no Per column; a per-kg line prints kg as its unit', G.cols.map(function (c) { return c.h; }).join() + '|' + G.rows.map(function (r) { return r[6]; }).join(), 'No.,Item,Specification,Unit wt (kg),Qty,Total wt (kg),Unit,Rate (BDT),Amount (BDT)|kg / month,pc');
          EQ('B52-10 Item and Specification the same width', G.cols[1].w === G.cols[2].w && G.cols[1].w > 60, true);
        } catch (x) { eq('B52 block ran to the end (after ' + LAST + ')', String(x && x.stack || x), 'no error'); } })();
