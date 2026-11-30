        // ---- Batch 20 (30 Nov, harness only): B20-1 access + web list, B20-2 tag required (production / GRN, job / quote), B20-3 production cost (direct costs, scrap value),
        //      B20-4 made for a job → that job's cost of goods (+ stock part), raw-material bill + production expense not counted twice, B20-5 own stock → stock cost → COGS,
        //      B20-6 rental fleet → fixed asset (once, locks), B20-7 company P/L (cost of goods, stock bought), B20-8 untraced list + tag fixes, B20-9 trace job / production
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b20y@t.com', 'b20h@t.com', 'b20a@t.com', 'b20d@t.com', 'b20v@t.com', 'b20p@t.com', 'b20s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tY = add(em[0], { YW: 2 }), tH = add(em[1], { YW: 3 }), tA = add(em[2], { AC: 2 }), tD = add(em[3], oDir_()), tV = add(em[4], { AC: 1 }), tP = add(em[5], { PS: 1 }), tS = add(em[6], { SC: 3 }), N = 0, nn = function () { return 'btwentynonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          rc(); var T = officeWsList(tY).today, DY = function (k) { return oQDay_(oQDn_(T) + k); }, MON = DY(-1).slice(0, 7);
          var J20 = 'CAE/J/2026/4920', J21 = 'CAE/J/2026/4921', J22 = 'CAE/J/2026/4922', J23 = 'CAE/J/2026/4923', Q = function (n) { return 'CAE/Q/2026/' + n; };
          db.insert('Items', [{ ItemCode: 'RM-2001', Name: 'B20 pipe', Unit: 'm', WeightKg: 2, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'RM-2002', Name: 'B20 plate', Unit: 'kg', StockTracked: 'Yes', Status: 'Active' },
            { ItemCode: 'MD-2001', Name: 'B20 frame', Unit: 'pc', WeightKg: 10, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'MD-2002', Name: 'B20 brace', Unit: 'pc', WeightKg: 2, StockTracked: 'Yes', Status: 'Active' }]);
          [4920, 4921, 4922, 4923].forEach(function (n) { db.insert('Quotes', { QuoteNo: Q(n), Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: n === 4923 ? 'Sent' : 'Accepted', QuoteDate: oDayCell_(DY(-9)), VATPct: 0, AdvancePct: 0 }); });
          [[J20, 4920, 'Mobilising'], [J21, 4921, 'Mobilising'], [J22, 4922, 'Closed']].forEach(function (j) { db.insert('Jobs', { JobNo: j[0], QuoteNo: Q(j[1]), CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Sale', Status: j[2] }); });
          db.insert('Suppliers', { SupID: 'SUP-2001', Name: 'B20 Steel Co', Status: 'Active' }); ['Status', 'VAT'].forEach(function (c) { db.ensureColumn('Expenses', c); });
          rc(); var PL0 = officeFaPl(tV, MON).rows.filter(function (r) { return r.mon === MON; })[0];
          db.insert('Bills', [{ BillID: 'BILL-20001', SupID: 'SUP-2001', SupplierInvNo: 'P-1', BillDate: oDayCell_(DY(-5)), JobNo: J20, Amount: 10000, VAT: 0, Status: 'Unpaid' },
            { BillID: 'BILL-20002', SupID: 'SUP-2001', SupplierInvNo: 'PAINT-1', BillDate: oDayCell_(DY(-2)), JobNo: '', Amount: 1200, VAT: 0, Status: 'Unpaid' },
            { BillID: 'BILL-20003', SupID: 'SUP-2001', SupplierInvNo: 'TR-1', BillDate: oDayCell_(DY(-1)), JobNo: J20, Amount: 500, VAT: 0, Status: 'Unpaid' }]);
          db.insert('Expenses', { ExpID: 'EXP-20001', ExpDate: oDayCell_(DY(-2)), Category: 'Labour', JobNo: J20, Payee: 'Welders', Amount: 900, VAT: 0, Method: 'Cash', Status: 'Confirmed' });
          // B20-1 access + web list
          var CALLS = ['officeTrList', 'officeTrJob', 'officeTrProd', 'officeTrTag', 'officeTrLink', 'officeTrAsset'];
          rc(); var LP = officeTrList(tP), LV = (rc(), officeTrList(tV));
          EQ('B20-1 PS View sees the trace without amounts, AC View with amounts, SC refused, PS may not tag, YW Staff may not link, AC View may not link / tag; the 6 calls are on the web list and gate first',
            [LP.money, 'inc' in (LP.jobs[0] || {}), LV.money, LV.can.tag, LV.can.link, E(function () { rc(); officeTrList(tS); }), E(function () { rc(); officeTrTag(tP, { t: 'GRN', id: 'x' }); }), E(function () { rc(); officeTrLink(tY, { prod: 'x' }); }),
              E(function () { rc(); officeTrLink(tV, { prod: 'x' }); }), E(function () { rc(); officeTrAsset(tY, 'x'); }),
              CALLS.filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f]).slice(0, 120)); }).join() || 'all'].join('|'),
            'false|false|true|false|false|NOACCESS|NOACCESS|NOACCESS|NOACCESS|NOACCESS|all');
          // B20-2 tag required
          var GI = function (o) { rc(); return officeStockIn(tD, Object.assign({ nonce: nn(), date: DY(-5), item: 'RM-2001', qty: 100, unit: 'm', loc: 'LOC-YARD', cost: 100, sup: 'SUP-2001' }, o)); };
          var PR = function (t, o) { rc(); return officeProdSave(t || tD, Object.assign({ nonce: nn(), date: DY(-2), loc: 'LOC-YARD', ins: [{ item: 'RM-2002', qty: 1 }], outs: [{ item: 'MD-2002', qty: 1 }] }, o)); };
          var e2 = [E(function () { GI({}); }), E(function () { GI({ for: 'Sale stock' }); }), E(function () { GI({ for: 'Job', job: J22 }); }), E(function () { GI({ for: 'Job' }); })];
          var g1 = GI({ for: 'Job', job: J20, bill: 'BILL-20001' }), G1 = must(db, 'StockIns', 'GRNNo', g1.no);
          var g2 = GI({ for: 'Own stock', item: 'RM-2002', qty: 100, unit: 'kg', cost: 50 }), G2 = must(db, 'StockIns', 'GRNNo', g2.no);
          var e2b = [E(function () { PR(tD, {}); }), E(function () { PR(tD, { for: 'Own stock' }); }), E(function () { PR(tD, { for: 'Job', quote: Q(4999) }); })];
          var p4 = PR(tY, { for: 'Job', quote: Q(4923) }), P4 = must(db, 'Productions', 'ProdID', p4.no);
          EQ('B20-2 a GRN / production without what it is for is refused (GRN: Job / Own stock; production: Job / Sale stock / Rental fleet), a closed job and an unknown quote are refused; tags kept (quote without a job = ForQuote)',
            e2.concat(e2b).concat([G1.ForKind + ' ' + G1.ForJob, G2.ForKind + ' ' + G2.ForJob, P4.ForKind + ' ' + P4.ForJob + ' ' + P4.ForQuote]).join('|'),
            'BADINPUT|for|BADINPUT|for|BADINPUT|job|BADINPUT|job|BADINPUT|for|BADINPUT|for|BADINPUT|quote|Job ' + J20 + '|Own stock |Job  ' + Q(4923));
          // B20-3 production cost: raw + direct costs − scrap value
          rc(); var p1 = officeProdSave(tD, { for: 'Job', job: J20, nonce: nn(), date: DY(-2), loc: 'LOC-YARD', ins: [{ item: 'RM-2001', qty: 50 }], outs: [{ item: 'MD-2001', qty: 10 }], scrap: { item: 'SCR-0001', qty: 5 }, scrapRate: 20 });
          rc(); var l1 = officeTrLink(tA, { prod: p1.no, t: 'E', id: 'EXP-20001', on: true }); rc(); var l2 = officeTrLink(tA, { prod: p1.no, t: 'B', id: 'BILL-20002', on: true }); rc(); var l2b = officeTrLink(tA, { prod: p1.no, t: 'B', id: 'BILL-20002', on: true });
          var C1 = oB20Prods_(db)[p1.no];
          EQ('B20-3 production cost = raw 50 m × 100 + labour expense 900 + painting bill 1,200 − scrap 5 kg × 20 = 7,000 → 700 a frame; linking again = same; a GRN bill or a cost on another production can\'t be linked',
            [C1.mat, C1.dsum, C1.sval, C1.tot, C1.outs[0].uc, l2b.again === true, E(function () { rc(); officeTrLink(tA, { prod: p4.no, t: 'E', id: 'EXP-20001', on: true }); }), E(function () { rc(); officeTrLink(tA, { prod: p1.no, t: 'B', id: 'BILL-20001', on: true }); }),
              must(db, 'Productions', 'ProdID', p1.no).ScrapRate].join('|'), '5000|2100|100|7000|700|true|LINKED|' + p1.no + '|LINKED|stock|20');
          // B20-4 / B20-5: made for a job + own stock → cost of goods on the Sale challans
          rc(); var p2 = PR(tD, { for: 'Sale stock', ins: [{ item: 'RM-2002', qty: 40 }], outs: [{ item: 'MD-2001', qty: 4 }] });
          var sale = function (j, q) { rc(); var c = officeChallanSave(tD, { kind: 'Sale', job: j, src: '', from: 'LOC-YARD', date: DY(-1), veh: 'DM-TA-2020', notes: '', lines: [{ it: 'MD-2001', q: q }] }); rc(); officeChallanPost(tD, c.no, c.ev, ''); return c.no; };
          var c20 = sale(J20, 12), c21 = sale(J21, 2); rc(); var JP = officeJobPl(tV, J20), JP21 = (rc(), officeJobPl(tV, J21)), sc = {};
          EQ('B20-4 job P/L: 10 frames made for the job at 700 + 2 from stock at 500 = cost of goods 8,000; the GRN raw-material bill (10,000) and the production\'s labour expense are not job costs again; transport bill 500 stays',
            [JP.job.cogs, JP.job.bills, JP.job.exp, JP.job.cost, JP.cogs.map(function (l) { return l.q + '@' + l.uc + ':' + (l.src === 'Stock' ? 'Stock' : 'PRD'); }).join(','), JP.bills.filter(function (b) { return b.id === 'BILL-20001'; })[0].stk].join('|'), '8000|500|0|8500|10@700:PRD,2@500:Stock|10000');
          EQ('B20-5 own stock: the stock cost of a frame = the Sale-stock production (2,000 / 4 = 500, job-made ones left out); sold on another job = cost of goods 1,000; with the VAT filter no cost of goods',
            [oB8Cost_(db, 'MD-2001', sc), JP21.job.cogs, (rc(), officeJobPl(tV, J21, 'NOVAT')).job.cogs].join('|'), '500|1000|0');
          // B20-6 rental fleet → fixed asset
          var p3 = PR(tD, { for: 'Rental fleet', ins: [{ item: 'RM-2002', qty: 20 }], outs: [{ item: 'MD-2002', qty: 10 }] });
          rc(); var a1 = officeTrAsset(tA, p3.no), A1 = must(db, 'Assets', 'AssetID', a1.id); rc(); var a1b = officeTrAsset(tA, p3.no);
          EQ('B20-6 rental fleet made → one SCF asset at the production cost (1,000, 10 × MD-2002); twice = same; then the production can\'t be cancelled, re-costed or re-tagged; a job production is not fleet; YW can\'t',
            [A1.Class, A1.Cost, A1.ItemCode + ' ' + A1.Qty, A1.ProdID === p3.no, must(db, 'Productions', 'ProdID', p3.no).AssetID === a1.id, a1b.id === a1.id && a1b.again, E(function () { rc(); officeProdCancel(tH, p3.no, 'x'); }),
              E(function () { rc(); officeTrLink(tA, { prod: p3.no, t: 'E', id: 'EXP-20001', on: false }); }), E(function () { rc(); officeTrTag(tY, { t: 'PRD', id: p3.no, for: 'Sale stock' }); }), E(function () { rc(); officeTrAsset(tA, p1.no); }), E(function () { rc(); officeTrAsset(tY, p3.no); })].join('|'),
            'SCF|1000|MD-2002 10|true|true|true|FAPROD|' + a1.id + '|FALOCK|FALOCK|NOTFLEET|NOACCESS');
          // B20-7 company P/L
          rc(); var PL1 = officeFaPl(tV, MON).rows.filter(function (r) { return r.mon === MON; })[0], d = function (k) { return Math.round(((PL1[k] || 0) - (PL0[k] || 0)) * 100) / 100; };
          var mG = DY(-5).slice(0, 7) === MON;
          EQ('B20-7 company P/L of the month: cost of goods 9,000 (both jobs), job costs + 500 (transport only), office costs unchanged (painting bill on the production), stock bought = GRN bill 10,000 + painting 1,200',
            [d('cogs'), d('jobc'), d('off'), mG ? d('stk') : 11200, Math.round((PL1.gross - PL1.inc + PL1.jobc + PL1.cogs) * 100) / 100].join('|'), '9000|500|0|11200|0');
          // B20-8 untraced + fixes
          db.insert('Productions', { ProdID: 'CAE/PRD/2026/990', ProdDate: oDayCell_(DY(-3)), LocID: 'LOC-YARD', Status: 'Posted', InCost: 0 }); db.insert('ProdLines', { ProdLineID: 'PRL-99001', ProdID: 'CAE/PRD/2026/990', Dir: 'Out', ItemCode: 'MD-2002', Qty: 1, UnitCost: 0, Cost: 0 });
          db.insert('StockIns', { GRNNo: 'CAE/GRN/2026/990', InDate: oDayCell_(DY(-3)), ItemCode: 'RM-2002', Qty: 1, LocID: 'LOC-YARD', Status: 'Posted' });
          db.insert('POs', { PONo: 'CAE/PO/2026/990', SupID: 'SUP-2001', PODate: oDayCell_(DY(-3)), JobNo: '', Status: 'Received' }); db.insert('POLines', [{ LineID: 'POL-99001', PONo: 'CAE/PO/2026/990', ItemCode: 'RM-2001', Qty: 10, Rate: 90, QtyReceived: 10 }, { LineID: 'POL-99002', PONo: 'CAE/PO/2026/990', ItemCode: '', Description: 'Cutting', Qty: 1, Rate: 100 }]);
          db.insert('Bills', { BillID: 'BILL-20004', SupID: 'SUP-2001', BillDate: oDayCell_(DY(-3)), PONo: 'CAE/PO/2026/990', JobNo: '', Amount: 1000, VAT: 0, Status: 'Unpaid' });
          var U = function () { rc(); return officeTrList(tV).untr.map(function (u) { return u.t + ':' + u.id; }).filter(function (k) { return /990|20004|4923/.test(k); }).sort().join(','); }, u0 = U();
          var bx = oB20BillX_(db, oB20Prods_(db))['BILL-20004'];
          var f8 = [E(function () { rc(); officeTrTag(tY, { t: 'PRD', id: 'CAE/PRD/2026/990', for: 'Sale stock' }); }), E(function () { rc(); officeTrTag(tY, { t: 'GRN', id: 'CAE/GRN/2026/990', for: 'Own stock' }); }),
            E(function () { rc(); officeTrTag(tY, { t: 'PO', id: 'CAE/PO/2026/990', for: 'Job', job: J20 }); }), E(function () { rc(); officeTrTag(tY, { t: 'PO', id: 'CAE/PO/2026/990', for: 'Own stock' }); }), E(function () { rc(); officeTrTag(tY, { t: 'PO', id: 'CAE/PO/2026/990', for: 'Job', job: J21 }); })];
          var u1 = U();
          EQ('B20-8 untraced: production, GRN, raw-material PO and its bill without a tag are listed (a quote-tagged production is not); the bill\'s raw-material share (900 / 1,000) is stock; tags fix them; a PO on a job can\'t become own stock or another job',
            [u0, bx.amt + ' ' + bx.why, f8.map(function (x) { return x.split('|')[0]; }).join(','), u1 || 'none', must(db, 'POs', 'PONo', 'CAE/PO/2026/990').JobNo === J20].join('|'),
            'BILL:BILL-20004,GRN:CAE/GRN/2026/990,PO:CAE/PO/2026/990,PRD:CAE/PRD/2026/990|900 PO raw material|ok,ok,ok,BADINPUT,BADINPUT|none|true');
          // B20-9 trace screens
          db.insert('Jobs', { JobNo: J23, QuoteNo: Q(4923), CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Sale', Status: 'Awaiting order' });
          rc(); var TJ = officeTrJob(tA, J20), TJ23 = (rc(), officeTrJob(tA, J23)), TP = (rc(), officeTrProd(tA, p1.no)), TPp = (rc(), officeTrProd(tP, p1.no)), TJp = (rc(), officeTrJob(tP, J20));
          EQ('B20-9 job trace: GRN (supplier, bill), production (cost, sold), Sale challan with its cost of goods, P/L; a quote-tagged production shows on the job made later; production trace: raw material ← GRN ← supplier / bill, direct costs, where the frames went; no money to PS',
            [TJ.grns.map(function (g) { return g.no === g1.no && g.sup + ' ' + g.bill; }).filter(Boolean).join(), TJ.prods.map(function (p) { return p.no + ' ' + p.tot + ' ' + p.outs[0].sold; }).join(), TJ.chs.filter(function (c) { return c.no === c20; }).map(function (c) { return c.kind + ' ' + c.cogs; }).join(), TJ.pl.cogs + ' ' + TJ.pl.pl,
              TJ23.prods.map(function (p) { return p.no; }).join() === p4.no, TP.ins[0].src[0].t + ' ' + TP.ins[0].src[0].no + ' ' + TP.ins[0].src[0].sup + ' ' + TP.ins[0].src[0].bill, TP.dir.length, TP.sold.map(function (s) { return s.job + ' ' + s.q; }).join(),
              TP.cand.exps.some(function (e) { return e.id === 'EXP-20001'; }), 'tot' in TPp, 'dir' in TPp, 'pl' in TJp, E(function () { rc(); officeTrJob(tA, 'CAE/J/2026/0000'); })].join('|'),
            'B20 Steel Co BILL-20001|' + p1.no + ' 7000 10|Sale 8000|8000 -8500|true|GRN ' + g1.no + ' B20 Steel Co BILL-20001|2|' + J20 + ' 10|false|false|false|false|NOTFOUND');
        } catch (e) { eq('B20 block threw after ' + LAST, String(e && e.stack || e).slice(0, 500), ''); } })();
