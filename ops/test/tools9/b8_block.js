        // ---- Batch 8 (29 Nov, harness only): B8-1 setup + workshop list, B8-2 raw material in (units), B8-3 production + cost carried, B8-4 production cancel,
        //      B8-5 repair to new sizes (Conversion engine) + scrap kg, B8-6 scrap sale, B8-7 bought for an order (Sale challan, no stock in / out)
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b8y@t.com', 'b8h@t.com', 'b8a@t.com', 'b8d@t.com', 'b8a3@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tY = add(em[0], { YW: 2 }), tH = add(em[1], { YW: 3 }), tA = add(em[2], { AC: 2 }), tD = add(em[3], oDir_()), N8 = 0, nn = function () { return 'beightnonce' + (100000000000 + (++N8)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var at = function (c, l) { return Math.round(((oStQty_(db)[c] || {})[l] || 0) * 1000) / 1000; };
          db.insert('Items', [{ ItemCode: 'RM-0001', Name: 'MS pipe 48.3 mm', Unit: 'm', WeightKg: 3.56, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'RM-0002', Name: 'MS plate 6 mm', Unit: 'kg', StockTracked: 'Yes', Status: 'Active' },
            { ItemCode: 'RL-B8S', Name: 'B8 standard', Unit: 'pc', WeightKg: 5, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'RL-B8L', Name: 'B8 ledger', Unit: 'pc', WeightKg: 3, StockTracked: 'Yes', Status: 'Active' }]);
          // B8-1 setup on first open by a writer
          rc(); var w1 = officeWsList(tY), lt = function (id) { return (find(db.rows('Locations'), 'LocID', id) || {}).Type; };
          EQ('B8-1 first open: workshop tabs, LOC-PROD, scrap item SCR-0001 (kg), units nos / tonne listed, raw items flagged, no money to YW',
            [['StockIns', 'Productions', 'ProdLines', 'ScrapSales'].every(function (t) { return db.hasTab(t); }), lt('LOC-PROD'), lt('LOC-SCRAP'), (find(db.rows('Items'), 'ItemCode', 'SCR-0001') || {}).Unit, w1.units.indexOf('nos') >= 0 && w1.units.indexOf('tonne') >= 0,
              w1.items.filter(function (i) { return i.rm; }).map(function (i) { return i.code; }).join(), w1.items.some(function (i) { return i.scr && i.code === 'SCR-0001'; }), w1.money, 'cost' in w1.items[0], w1.can, w1.sale, db.headers('Conversions').indexOf('Nonce') >= 0].join('|'),
            'true|Workshop|Scrap|kg|true|RM-0001,RM-0002|true|false|false|true|false|true');
          // B8-2 raw material in
          rc(); var n2 = nn(), g1 = officeStockIn(tD, { for: 'Own stock', nonce: n2, date: '2026-11-18', item: 'RM-0002', qty: 2, unit: 'tonne', loc: 'LOC-YARD', cost: 95000, ref: 'INV-77' });
          rc(); var g1b = officeStockIn(tD, { for: 'Own stock', nonce: n2, date: '2026-11-18', item: 'RM-0002', qty: 2, unit: 'tonne', loc: 'LOC-YARD', cost: 95000 });
          rc(); var g2 = officeStockIn(tD, { for: 'Own stock', nonce: nn(), date: '2026-11-18', item: 'RM-0001', qty: 712, unit: 'kg', loc: 'LOC-YARD', cost: 100 });
          rc(); var g3 = officeStockIn(tY, { for: 'Own stock', nonce: nn(), date: '2026-11-19', item: 'RM-0001', qty: 10, unit: 'm', loc: 'LOC-YARD', cost: 999 }), s3 = must(db, 'StockIns', 'GRNNo', g3.no);
          var G1 = must(db, 'StockIns', 'GRNNo', g1.no);
          EQ('B8-2 GRN: 2 tonne -> 2,000 kg @ Tk 95 / kg; 712 kg of pipe -> 200 m (3.56 kg / m) @ Tk 356 / m; retry = same GRN, one move; YW login: cost not kept; kg item in nos / bad unit / future date refused',
            [g1.no, g1.qty, G1.Amount, G1.UnitCost, G1.Status, g1b.again, g1b.no === g1.no, db.rows('StockMoves').filter(function (v) { return v.RefNo === g1.no; }).length, g2.qty, must(db, 'StockIns', 'GRNNo', g2.no).UnitCost, at('RM-0001', 'LOC-YARD'), at('RM-0002', 'LOC-YARD'), s3.UnitCost === '' && s3.Amount === '',
              E(function () { rc(); officeStockIn(tD, { for: 'Own stock', nonce: nn(), date: '2026-11-18', item: 'RM-0002', qty: 5, unit: 'nos', loc: 'LOC-YARD' }); }), E(function () { rc(); officeStockIn(tD, { for: 'Own stock', nonce: nn(), date: '2026-11-18', item: 'RM-0002', qty: 5, unit: 'bag', loc: 'LOC-YARD' }); }),
              E(function () { rc(); officeStockIn(tD, { for: 'Own stock', nonce: nn(), date: '2026-11-25', item: 'RM-0002', qty: 5, loc: 'LOC-YARD' }); }), E(function () { rc(); officeStockIn(tA, { for: 'Own stock', nonce: nn(), date: '2026-11-18', item: 'RM-0002', qty: 5, loc: 'LOC-YARD' }); })].join('|'),
            'CAE/GRN/2026/001|2000|190000|95|Posted|true|true|1|200|356|210|2000|true|NOCONV|nos|BADINPUT|unit|BADINPUT|date|NOACCESS');
          // B8-3 production: 120 m pipe -> 20 standards (5 kg) + 10 ledgers (3 kg) + 5 kg scrap; cost Tk 42,720 by weight (100 : 30)
          rc(); var n3 = nn(), P = { for: 'Sale stock', nonce: n3, date: '2026-11-19', loc: 'LOC-YARD', ins: [{ item: 'RM-0001', qty: 120 }], outs: [{ item: 'RL-B8S', qty: 20 }, { item: 'RL-B8L', qty: 10 }], scrap: { item: 'SCR-0001', qty: 5 }, notes: 'B8 run' };
          var p1 = officeProdSave(tY, P); rc(); var p1b = officeProdSave(tY, P), PL = db.rows('ProdLines').filter(function (l) { return l.ProdID === p1.no; });
          var cost = oB8Cost_(db, 'RM-0001', {}); // (200 x 356 + 10 x nothing) / 200 = 356 (a GRN with no cost is not counted)
          EQ('B8-3 production: pipe 210 -> 90 m, +20 / +10 made, 5 kg scrap at LOC-SCRAP; cost 120 x 356 = 42,720 carried by weight (32,861.54 / 9,858.46); retry = same; weights in / out',
            [p1.no, cost, must(db, 'Productions', 'ProdID', p1.no).InCost, at('RM-0001', 'LOC-YARD'), at('RL-B8S', 'LOC-YARD'), at('RL-B8L', 'LOC-YARD'), at('SCR-0001', 'LOC-SCRAP'), at('RM-0001', 'LOC-PROD'),
              PL.map(function (l) { return l.Dir + ':' + l.ItemCode + ':' + l.Cost; }).join(','), p1b.again && p1b.no === p1.no, db.rows('StockMoves').filter(function (v) { return v.RefNo === p1.no; }).length, p1.kgIn, p1.kgOut, oB8Cost_(db, 'RL-B8S', {})].join('|'),
            'CAE/PRD/2026/001|356|42720|90|20|10|5|120|In:RM-0001:42720,Out:RL-B8S:32861.54,Out:RL-B8L:9858.46,Scrap:SCR-0001:|true|4|427.2|135|1643.0769');
          var R3 = function (o) { return E(function () { rc(); officeProdSave(tY, Object.assign({ for: 'Sale stock', nonce: nn(), date: '2026-11-19', loc: 'LOC-YARD', ins: [{ item: 'RM-0001', qty: 1 }], outs: [{ item: 'RL-B8L', qty: 1 }] }, o)); }); };
          EQ('B8-3b refused: more than the yard has, made = used, scrap item not scrap, scrap as made, nothing made, AC login',
            [R3({ ins: [{ item: 'RM-0001', qty: 500 }] }), R3({ outs: [{ item: 'RM-0001', qty: 1 }] }), R3({ scrap: { item: 'RM-0002', qty: 1 } }), R3({ outs: [{ item: 'SCR-0001', qty: 1 }] }), R3({ outs: [] }),
              E(function () { rc(); officeProdSave(tA, { for: 'Sale stock', nonce: nn(), date: '2026-11-19', loc: 'LOC-YARD', ins: [{ item: 'RM-0001', qty: 1 }], outs: [{ item: 'RL-B8L', qty: 1 }] }); })].join('|'),
            'SHORT|RM-0001 90|BADINPUT|made RM-0001 (also used: use less of it instead)|BADINPUT|scrap item|BADINPUT|made SCR-0001 (scrap goes in Scrap)|BADINPUT|made|NOACCESS');
          // B8-4 cancel
          rc(); var p2 = officeProdSave(tY, { for: 'Sale stock', nonce: nn(), date: '2026-11-19', loc: 'LOC-YARD', ins: [{ item: 'RM-0001', qty: 10.5 }], outs: [{ item: 'RL-B8L', qty: 2 }] });
          var mid = [at('RM-0001', 'LOC-YARD'), at('RL-B8L', 'LOC-YARD')].join('/');
          rc(); var c4y = E(function () { officeProdCancel(tY, p2.no, 'wrong'); }); rc(); officeProdCancel(tH, p2.no, 'typed twice'); rc();
          EQ('B8-4 production cancel: head only; stock back (decimal qty), status Cancelled + reason; twice = STATE',
            [mid, c4y, at('RM-0001', 'LOC-YARD'), at('RL-B8L', 'LOC-YARD'), must(db, 'Productions', 'ProdID', p2.no).Status, must(db, 'Productions', 'ProdID', p2.no).CancelReason, E(function () { officeProdCancel(tH, p2.no, 'again'); })].join('|'),
            '79.5/12|NOACCESS|90|10|Cancelled|typed twice|STATE|Cancelled');
          // B8-5 repair to new sizes: 2 damaged standards in Repair -> 2 ledgers (cut) + 3 kg scrap
          db.insert('Damage', { DamageID: 'DMG-08001', ItemCode: 'RL-B8S', QtyDamaged: 2, Status: 'Open', JobNo: '' });
          db.insert('StockMoves', { MoveID: 'MV-B8R1', MoveDate: new Date(2026, 10, 19), ItemCode: 'RL-B8S', Qty: 2, FromLoc: 'LOC-YARD', ToLoc: 'LOC-REPAIR', RefType: 'Transfer', RefNo: 'B8T', JobNo: '' });
          rc(); var w5 = officeWsList(tY);
          rc(); var n5 = nn(), RP = { nonce: n5, date: '2026-11-20', damageId: 'DMG-08001', qty: 2, outs: [{ item: 'RL-B8L', qty: 2 }], scrap: { item: 'SCR-0001', qty: 3 } };
          var q5 = E(function () { rc(); officeRepairSave(tY, Object.assign({}, RP, { nonce: nn(), qty: 3 })); }), r5 = officeRepairSave(tY, RP); rc(); var r5b = officeRepairSave(tY, RP), cv5 = must(db, 'Conversions', 'ConvID', r5.no);
          EQ('B8-5 repair: open damage listed; Cut via the Conversion engine (Damage outcome), Repair 2 -> 0, ledgers +2, 3 kg scrap; retry = same; more than the damage row refused',
            [w5.dmg.some(function (d) { return d.id === 'DMG-08001' && d.qty === 2; }), q5, r5.outcome, cv5.Status, cv5.Nonce === n5, must(db, 'Damage', 'DamageID', 'DMG-08001').Outcome, at('RL-B8S', 'LOC-REPAIR'), at('RL-B8L', 'LOC-YARD'), at('SCR-0001', 'LOC-SCRAP'), r5b.again && r5b.no === r5.no].join('|'),
            'true|BADINPUT|qty (damage row has 2)|Cut|Posted|true|Cut|0|12|8|true');
          rc(); officeRepairCancel(tH, r5.no, 'B8 undo');
          EQ('B8-5b repair cancel: back in Repair, outcome cleared, scrap kg reversed', [at('RL-B8S', 'LOC-REPAIR'), at('RL-B8L', 'LOC-YARD'), at('SCR-0001', 'LOC-SCRAP'), must(db, 'Damage', 'DamageID', 'DMG-08001').Outcome, must(db, 'Conversions', 'ConvID', r5.no).Status].join('|'), '2|10|5||Cancelled');
          rc(); var r6 = officeRepairSave(tY, { nonce: nn(), date: '2026-11-20', damageId: 'DMG-08001', qty: 1, outs: [{ item: 'RL-B8S', qty: 1 }] });
          EQ('B8-5c repaired (same item back): Repaired, 1 to the yard', [r6.outcome, at('RL-B8S', 'LOC-REPAIR'), at('RL-B8S', 'LOC-YARD')].join('|'), 'Repaired|1|19');
          // B8-6 scrap sale
          rc(); var n6 = nn(), s6 = officeScrapSale(tA, { nonce: n6, date: '2026-11-20', item: 'SCR-0001', qty: 4.5, rate: 40, buyer: 'Kabir Scrap Traders', method: 'Cash' }); rc(); var s6b = officeScrapSale(tA, { nonce: n6, date: '2026-11-20', item: 'SCR-0001', qty: 4.5, rate: 40, buyer: 'x', method: 'Cash' });
          var S6 = must(db, 'ScrapSales', 'SSID', s6.no);
          EQ('B8-6 scrap sale: 4.5 kg x 40 = Tk 180 (scrap 5 -> 0.5, sold); retry = same; more than there / YW2 / not a scrap item / no buyer refused; cancel: AC2 no, head yes',
            [s6.no, S6.Amount, S6.Status, at('SCR-0001', 'LOC-SCRAP'), at('SCR-0001', 'LOC-SOLD'), s6b.no === s6.no,
              E(function () { rc(); officeScrapSale(tA, { nonce: nn(), date: '2026-11-20', item: 'SCR-0001', qty: 1, rate: 40, buyer: 'K', method: 'Cash' }); }), E(function () { rc(); officeScrapSale(tY, { nonce: nn(), date: '2026-11-20', item: 'SCR-0001', qty: 0.1, rate: 40, buyer: 'K', method: 'Cash' }); }),
              E(function () { rc(); officeScrapSale(tA, { nonce: nn(), date: '2026-11-20', item: 'RM-0002', qty: 1, rate: 40, buyer: 'K', method: 'Cash' }); }), E(function () { rc(); officeScrapSale(tA, { nonce: nn(), date: '2026-11-20', item: 'SCR-0001', qty: 0.1, rate: 40, buyer: '', method: 'Cash' }); }),
              E(function () { rc(); officeScrapSaleCancel(tA, s6.no, 'x'); }), E(function () { rc(); officeScrapSaleCancel(tH, s6.no, 'weighed wrong'); }), at('SCR-0001', 'LOC-SCRAP')].join('|'),
            'CAE/SS/2026/001|180|Posted|0.5|4.5|true|SHORT|SCR-0001 0.5 kg|NOACCESS|BADINPUT|scrap item|BADINPUT|buyer|NOACCESS|ok|5');
          rc(); var w6 = officeWsList(tA);
          EQ('B8-6b list for a money login: records of each kind with amounts / costs', [w6.money, w6.rec.grn.length, w6.rec.prod.length, w6.rec.conv.filter(function (c) { return c.no === r6.no; }).length, w6.rec.ss[0].amt, w6.rec.grn.filter(function (g) { return g.no === g1.no; })[0].amt, w6.sale].join('|'), 'true|3|2|1|180|190000|true');
          // B8-7 bought for an order: a Sale challan with Material source = bought, no stock in / out, not rent payable
          db.insert('Quotes', { QuoteNo: 'CAE/Q/2026/4981', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Accepted', QuoteDate: new Date(2026, 10, 18), VATPct: 0, AdvancePct: 0 });
          db.insert('Jobs', { JobNo: 'CAE/J/2026/4981', QuoteNo: 'CAE/Q/2026/4981', CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Sale', Status: 'Mobilising' });
          var y0 = at('TC-TUBE-3', 'LOC-YARD'); rc();
          var c7 = officeChallanSave(tD, { kind: 'Sale', job: 'CAE/J/2026/4981', src: 'Vendor', from: 'LOC-YARD', date: '2026-11-20', veh: '', notes: '', lines: [{ it: 'TC-TUBE-3', q: 7 }] }); rc();
          var pp7 = officeChallanPost(tD, c7.no, c7.ev, ''), C7 = must(db, 'Challans', 'ChallanNo', c7.no), v7 = officeChallanGet(tD, c7.no); rc();
          EQ('B8-7 bought for an order: Sale challan posted (no vehicle needed), Supplier -> Sold, MatSource Vendor, no stock moves, yard unchanged, not in vendor rent payable',
            [C7.Status, C7.FromLoc + '>' + C7.ToLoc, C7.MatSource, db.rows('StockMoves').filter(function (v) { return v.RefNo === c7.no; }).length, at('TC-TUBE-3', 'LOC-YARD') === y0, v7.src, officeAcList(tD).vch.some(function (v) { return v.no === c7.no; })].join('|'),
            'Posted|LOC-SUPPLIER>LOC-SOLD|Vendor|0|true|Vendor|false');
          rc(); var cx7 = E(function () { officeChallanCancel(tD, c7.no, officeChallanGet(tD, c7.no).ev, 'B8 test'); }); rc();
          EQ('B8-7b the bought-for-order sale cancels (nothing to move back)', [cx7, must(db, 'Challans', 'ChallanNo', c7.no).Status, at('TC-TUBE-3', 'LOC-YARD') === y0].join('|'), 'ok|Cancelled|true');
        } catch (e) { eq('B8 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();

