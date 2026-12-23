        // ---- B46 (23 Dec, harness only): PO / RFQ / invoice / debit note / return challan show the size in its own column, never inside the name.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var S = function (d, it) { var p = oSzSplit_(d, it); return p.name + '|' + p.size; };
          EQ('B46-1 the item size is split off, with or without a hire label after it', [S('Mobile tower frame · 1.35 m · RD4', { Size: '1.35 m · RD4' }), S('MS tube, 3000 mm', { Size: '3000 mm' }), S('MS tube · 3000 mm · hire 1 to 30', { Size: '3000 mm' })].join(';'),
            'Mobile tower frame|1.35 m · RD4;MS tube|3000 mm;MS tube · hire 1 to 30|3000 mm');
          EQ('B46-2 a quoted size is split off without an item; other text stays', [S('MS tube · Ø48.3 × 3.2 × 3000 mm'), S('Tower · 11 mH'), S('Frame scaffold — rental'), S('Ledger · hire 1 Jan 2027 to 30 Jan 2027')].join(';'),
            'MS tube|Ø48.3 × 3.2 × 3000 mm;Tower|11 mH;Frame scaffold — rental|;Ledger · hire 1 Jan 2027 to 30 Jan 2027|');
          db.insert('Items', [{ ItemCode: 'B46-TUBE', Name: 'MS tube', Category: 'Tube & coupler', Size: '3000 mm', Unit: 'pc', IsSet: 'No', Status: 'Active' }]);
          db.insert('Suppliers', [{ SupID: 'SUP-0461', Name: 'B46 Supplier', Status: 'Active' }]);
          db.insert('POs', [{ PONo: 'CAE/PO/2026/461', SupID: 'SUP-0461', PODate: toDate('1-Dec-2026'), VATPct: 0, Status: 'Draft' }]);
          db.insert('POLines', [{ LineID: 'POL-46001', PONo: 'CAE/PO/2026/461', ItemCode: 'B46-TUBE', Description: 'MS tube · 3000 mm', Unit: 'pc', Qty: 4, Rate: 10 }]);
          var G = function (sp) { return sp.blocks.filter(function (b) { return b.t === 'grid'; })[0]; }, W = function (g) { return g.cols.reduce(function (s, c) { return s + c.w; }, 0); };
          var g = G(specPO(db, 'CAE/PO/2026/461'));
          EQ('B46-3 the PO prints Description and Size apart, same total width', [g.cols[2].h, g.cols[3].h, g.rows[0][2], g.rows[0][3], W(g)].join('|'), 'Description|Size|MS tube|3000 mm|482');
          db.insert('Invoices', [{ InvNo: 'CAE/INV/2026/461', Kind: 'Sale', InvDate: toDate('1-Dec-2026'), CustID: '', JobNo: '', VATPct: 0, Status: 'Draft' }]);
          db.insert('InvoiceLines', [{ LineID: 'IL-46001', InvNo: 'CAE/INV/2026/461', ItemCode: 'B46-TUBE', Description: 'MS tube · 3000 mm', Unit: 'pc', Qty: 4, Months: '', Rate: 10 }]);
          g = G(specInvoice(db, 'CAE/INV/2026/461'));
          EQ('B46-4 the invoice prints Description and Size apart', [g.cols[1].h, g.cols[2].h, g.rows[0][1], g.rows[0][2], W(g)].join('|'), 'Description|Size|MS tube|3000 mm|482');
          db.insert('InvoiceLines', [{ LineID: 'IL-46002', InvNo: 'CAE/INV/2026/461', ItemCode: '', Description: 'Transport', Unit: 'lot', Qty: 1, Months: '', Rate: 5 }]);
          EQ('B46-5 a line with no size shows a dash', G(specInvoice(db, 'CAE/INV/2026/461')).rows[1][2], '—');
        } catch (e) { eq('B46 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
