        // ---- B52 (25 Dec, harness only): unit weight + rate per piece / kg; specification kept with the line.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          EQ('B52-1 per kg = unit kg x rate per piece, old line unchanged', [pcRate_({ RateBy: 'kg', WeightKg: 3.75, Rate: 100 }), pcRate_({ RateBy: 'pc', WeightKg: 3.75, Rate: 100 }), pcRate_({ Rate: 7 })].join(), '375,100,7');
          var d = pdfTestDb_(); var a = oKgUp_(d).length, b = oKgUp_(d).length;
          EQ('B52-2 the upgrade adds the columns once', [a > 0, b, d.headers('Items').indexOf('SaleRateKg') >= 0, d.headers('InvoiceLines').indexOf('RateBy') >= 0].join(), 'true,0,true,true');
          EQ('B52-3 an invoice line per kg needs a unit weight', (function () { try { oKgCells_(d, '', 'kg', 'line 1'); return 'ok'; } catch (x) { return String(x.message).split('|')[0]; } })(), 'BADINPUT');
          EQ('B52-4 invoice line weight cells', JSON.stringify(oKgCells_(d, 4.2, 'kg')), '{"WeightKg":4.2,"RateBy":"kg"}');
        } catch (x) { eq('B52 block ran to the end (after ' + LAST + ')', String(x && x.stack || x), 'no error'); } })();
