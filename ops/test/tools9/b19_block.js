        // ---- Batch 19 (30 Nov, harness only): B19-1 access + web list, B19-2 rates in Settings, B19-3 register (codes by class, retry, checks), B19-4 monthly runs
        //      (straight-line / reducing balance, residual, order, twice, no rate), B19-5 edit lock + cancel, B19-6 undo the latest run, B19-7 disposal, B19-8 company P/L, B19-9 PDF
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b19d@t.com', 'b19a@t.com', 'b19v@t.com', 'b19h@t.com', 'b19s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tD = add(em[0], oDir_()), tA = add(em[1], { AC: 2 }), tV = add(em[2], { AC: 1 }), tH = add(em[3], { AC: 3 }), tS = add(em[4], { SC: 3, PR: 3 }), N = 0, nn = function () { return 'bnineteennonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var FL = function (t) { rc(); return officeFaList(t || tV); }, L0 = FL(), MON = L0.today.slice(0, 7), M = function (k) { return oB17MonAdd_(MON, k); }, P3 = M(-3), P2 = M(-2), P1 = M(-1), DY = function (m) { return m + '-10'; };
          var AS = function (id) { return FL().assets.filter(function (a) { return a.id === id; })[0] || {}; }, SV = function (t, x) { rc(); return officeFaSave(t, x); };
          var PL0 = (rc(), officeFaPl(tV, '')), CALLS = ['officeFaList', 'officeFaGet', 'officeFaSave', 'officeFaCancel', 'officeFaRun', 'officeFaUndo', 'officeFaDispose', 'officeFaUndispose', 'officeFaPl', 'officeFaPdf'];
          // B19-1
          EQ('B19-1 AC View sees the register (empty, 6 classes, next run = this month), SC + PR refused (list, P/L, PDF), AC View may not add, AC Staff may not cancel / undo / dispose; the 10 calls are on the web list and gate first',
            [L0.assets.length, L0.cls.length, L0.next === MON, L0.can.add, E(function () { FL(tS); }), E(function () { rc(); officeFaPl(tS, ''); }), E(function () { rc(); officeFaPdf(tS); }),
              E(function () { SV(tV, { nonce: nn(), cls: 'MCH', name: 'x', date: DY(P3), cost: 10 }); }), E(function () { rc(); officeFaCancel(tA, 'FA-MCH-0001', 1, 'x'); }), E(function () { rc(); officeFaUndo(tA, 'DEP-' + P3 + '-1', 'x'); }),
              CALLS.filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all'].join('|'),
            '0|6|true|false|NOACCESS|NOACCESS|NOACCESS|NOACCESS|NOACCESS|NOACCESS|all');
          // B19-2 rates in HR › Settings › Depreciation
          rc(); var g = officeSetGet(tD), dep = g.f.filter(function (f) { return f.g === 'dep'; });
          rc(); var s = officeSetSave(tD, { ev: g.ev, v: { DepMCHMethod: 'Straight-line', DepMCHRate: '12', DepVEHMethod: 'Reducing balance', DepVEHRate: '20', DepSCFMethod: 'Straight-line', DepSCFRate: '10' } });
          var c2 = FL().cls, cl = function (k) { return c2.filter(function (c) { return c.k === k; })[0]; };
          EQ('B19-2 Settings › Depreciation = method + rate per class (12 fields, blank, none guessed); saved as a fraction; the register shows them; a bad method refused',
            [dep.length, dep.every(function (f) { return f.v === ''; }), dep[0].opts.join('/'), s.saved.length, String(find(db.rows('Settings'), 'Key', 'DepMCHRate').Value), cl('MCH').m, cl('MCH').rate, cl('VEH').m, cl('VEH').rate, cl('FUR').m, cl('FUR').rate,
              E(function () { rc(); officeSetSave(tD, { ev: s.ev, v: { DepFURMethod: 'Sum of digits' } }); })].join('|'),
            '12|true|Straight-line/Reducing balance|6|0.12|Straight-line|12|Reducing balance|20|||BADINPUT|DepFURMethod');
          // B19-3 register
          db.insert('Suppliers', { SupID: 'SUP-1901', Name: 'B19 Machine Co', Status: 'Active' });
          rc(); var BL = officeBillSave(tA, { nonce: nn(), sup: 'SUP-1901', date: DY(P3), amt: 120000, inv: 'MC-1' }).id;
          var n1 = nn(), A1 = SV(tA, { nonce: n1, cls: 'MCH', name: 'Welding plant', serial: 'WP-77', date: DY(P3), cost: 120000, bill: BL, loc: 'Yard' }).id, A1b = SV(tA, { nonce: n1, cls: 'MCH', name: 'Welding plant', date: DY(P3), cost: 120000 });
          var A2 = SV(tA, { nonce: nn(), cls: 'VEH', name: 'Pickup', date: DY(P2), cost: 1000000, salvage: 100000 }).id;
          var A3 = SV(tA, { nonce: nn(), cls: 'SCF', name: 'MS tubes 3 m', date: DY(P3), cost: 50000, item: 'TC-TUBE-3', qty: 100 }).id;
          var A4 = SV(tA, { nonce: nn(), cls: 'FUR', name: 'Office desks', date: L0.today, cost: 30000 }).id;
          var A5 = SV(tA, { nonce: nn(), cls: 'MCH', name: 'Old drill', date: '2018-05-01', cost: 10000, open: 9900 }).id;
          var bad = function (x) { return E(function () { SV(tA, Object.assign({ nonce: nn(), cls: 'MCH', name: 'x', date: DY(P3), cost: 1000 }, x)); }); }, a1 = AS(A1);
          EQ('B19-3 codes by class (FA-MCH-0001, FA-VEH-0001, FA-SCF-0001 …), a retried save = the same asset, bill link shows the supplier, pre-2020 purchase allowed with depreciation before; refused: residual ≥ cost, before > cost − residual, future date, bad class, cancelled bill, unknown item, item without qty',
            [A1, A1b.id + '/' + A1b.again, A2, A3, A4, A5, a1.sup, a1.nbv, a1.st, AS(A5).nbv, AS(A3).item + '×' + AS(A3).qty, bad({ salvage: 1000 }), bad({ open: 1001 }), bad({ date: oB17MonAdd_(MON, 1) + '-01' }), bad({ cls: 'LAND' }),
              (db.update('Bills', find(db.rows('Bills'), 'BillID', BL), { Status: 'Cancelled' }), bad({ bill: BL })), (db.update('Bills', find(db.rows('Bills'), 'BillID', BL), { Status: 'Unpaid' }), bad({ item: 'NO-SUCH-1', qty: 1 })), bad({ item: 'TC-TUBE-3' })].join('|'),
            'FA-MCH-0001|FA-MCH-0001/true|FA-VEH-0001|FA-SCF-0001|FA-FUR-0001|FA-MCH-0002|B19 Machine Co|120000|Active|100|TC-TUBE-3×100|BADINPUT|residual value|BADINPUT|depreciation before|BADINPUT|purchase date|BADINPUT|class|BADINPUT|bill|BADINPUT|item|BADINPUT|qty');
          // B19-4 runs
          var RUN = function (m, go, t) { rc(); return officeFaRun(t || tA, m, go); }, pv = RUN(P3, false), ln = function (r, id) { return (r.lines.filter(function (l) { return l.id === id; })[0] || {}).amt; };
          var r3 = RUN(P3, true), r2b = RUN(P2, true), r1 = RUN(P1, true);
          EQ('B19-4 first run (any month): straight-line 1,200 (12% of 1,20,000 / 12), scaffold 416.67, old drill capped at its book value 100 -> 1,716.67; twice / out of order / future refused; reducing balance on the pickup 16,666.67 then 16,388.89; the old drill stops at 0; next = this month',
            [pv.tot, r3.id, r3.tot, ln(r3, A1), ln(r3, A3), ln(r3, A5), E(function () { RUN(P3, true); }), E(function () { RUN(P3, false); }), r2b.tot, ln(r2b, A2), ln(r2b, A5), r1.tot, ln(r1, A2),
              E(function () { RUN(oB17MonAdd_(MON, 1), true); }), FL().next === MON, AS(A1).nbv, AS(A2).nbv, AS(A5).nbv].join('|'),
            '1716.67|DEP-' + P3 + '-1|1716.67|1200|416.67|100|DEPDONE|' + P3 + '|DEPDONE|' + P3 + '|18283.34|16666.67||18005.56|16388.89|BADINPUT|month|true|116400|966944.44|0');
          var pvM = RUN(MON, false);
          EQ('B19-4b this month: desks (furniture, no rate set) -> the preview lists it, the run is refused (NORATE), nothing written; a month after the next is refused (order)',
            [pvM.missing.join(), E(function () { RUN(MON, true); }), FL().runs.length, E(function () { RUN(oB17MonAdd_(MON, -5), true); })].join('|'),
            'Furniture & fittings|NORATE|Furniture & fittings|3|DEPORDER|' + MON);
          var A6 = SV(tA, { nonce: nn(), cls: 'MCH', name: 'Late-added grinder', date: DY(P2), cost: 12000 }).id, pv6 = RUN(MON, false).lines.filter(function (l) { return l.id === A6; })[0] || {};
          EQ('B19-4c an asset added after its months were run (bought ' + P2 + ', runs up to ' + P1 + '): the next run catches up 3 months (120 × 3) in one line', [pv6.amt, pv6.n].join('|'), '360|3');
          // B19-5 edit lock + cancel
          var ed = function (id, x) { var a = AS(id); return E(function () { SV(tA, Object.assign({ id: id, ev: a.ev, cls: a.cls, name: a.name, serial: a.serial, date: a.d, cost: a.cost, salvage: a.salvage, open: a.open, bill: a.bill, loc: a.loc, job: a.job, item: a.item, qty: a.qty || '', notes: a.notes }, x)); }); };
          EQ('B19-5 depreciated asset: cost / date / residual locked (DEPLOCK), name + location may change, class never; cancel refused once depreciated; head cancels the desks (no runs) -> Cancelled; stale version refused',
            [ed(A1, { cost: 130000 }), ed(A1, { date: DY(P2) }), ed(A1, { name: 'Welding plant 400 A', loc: 'Workshop' }), AS(A1).name, ed(A1, { cls: 'TLS' }), E(function () { rc(); officeFaCancel(tH, A1, AS(A1).ev, 'x'); }),
              E(function () { rc(); officeFaCancel(tH, A4, 123, 'x'); }), E(function () { rc(); officeFaCancel(tH, A4, AS(A4).ev, ''); }), E(function () { rc(); officeFaCancel(tH, A4, AS(A4).ev, 'Entered twice'); }), AS(A4).st, ed(A4, { name: 'y' })].join('|'),
            'DEPLOCK|DEPLOCK|ok|Welding plant 400 A|BADINPUT|class|DEPLOCK|STALE|BADINPUT|reason|ok|Cancelled|FASTATE|Cancelled');
          // B19-6 undo the latest run
          EQ('B19-6 undo: not the latest refused (DEPLAST), AC Staff refused, head undoes the latest -> its lines stop counting; run again = a new id, same amounts + the late-added grinder 2 months (catch-up); a left-over line of a stopped run never counts',
            [E(function () { rc(); officeFaUndo(tH, r2b.id, 'x'); }), E(function () { rc(); officeFaUndo(tA, r1.id, 'x'); }), (rc(), officeFaUndo(tH, r1.id, 'Wrong rate')).id, AS(A2).nbv, FL().next === P1,
              (db.insert('DepLines', { RunID: 'DEP-' + P1 + '-2', Month: P1, AssetID: A1, Amount: 999, NBVOpen: 1, NBVClose: 0 }), AS(A1).nbv), (r1 = RUN(P1, true)).id, r1.tot, AS(A1).nbv, E(function () { rc(); officeFaUndo(tH, 'DEP-' + P1 + '-1', 'x'); })].join('|'),
            'DEPLAST|NOACCESS|DEP-' + P1 + '-1|983333.33|true|117600|DEP-' + P1 + '-3|18245.56|116400|FASTATE|Undone');
          // B19-7 disposal
          var DP = function (id, x, t) { rc(); return officeFaDispose(t || tH, id, AS(id).ev, x); };
          var dz = [E(function () { DP(A3, { date: DY(P1), kind: 'Sold', amt: 1, method: 'Cash', to: 'x' }); }), E(function () { DP(A3, { date: L0.today, kind: 'Sold', amt: 40000, method: 'Bank transfer' }); }), E(function () { DP(A3, { date: L0.today, kind: 'Scrapped' }); }),
            E(function () { DP(A3, { date: L0.today, kind: 'Sold', amt: 1, method: 'Cash', to: 'x' }, tA); })];
          var d3 = DP(A3, { date: L0.today, kind: 'Sold', amt: 40000, method: 'Bank transfer', ref: 'TT-1', to: 'Rahman Traders' }), d5 = DP(A5, { date: L0.today, kind: 'Written off', why: 'Burnt out' });
          var u5 = (rc(), officeFaUndispose(tH, A5, AS(A5).ev, 'Wrong asset')).id, s5 = AS(A5).st; DP(A5, { date: L0.today, kind: 'Written off', why: 'Burnt out' });
          var rM = RUN(MON, true);
          EQ('B19-7 disposal: in a month with a run refused (DEPRUN), sold needs a buyer, scrapped a reason, AC Staff refused; sold at 40,000 with book value 48,749.99 -> loss 8,749.99; undo a disposal before the run; this month run leaves both out (pickup + plant only); undo a disposal refused after that run',
            dz.concat([d3.nbv, d3.gain, AS(A3).st, AS(A3).disp.to, d5.gain, u5 === A5 && s5, rM.tot, rM.lines.length, ln(rM, A3) === undefined, ln(rM, A6), (rc(), officeFaGet(tV, A6)).lines[0].n, E(function () { rc(); officeFaUndispose(tH, A3, AS(A3).ev, 'x'); }), E(function () { DP(A1, { date: L0.today, kind: 'Scrapped', why: 'x' }); })]).join('|'),
            'DEPRUN|' + P1 + '|BADINPUT|buyer|BADINPUT|reason|NOACCESS|48749.99|-8749.99|Disposed|Rahman Traders|0|Active|17435.74|3|true|120|2|DEPRUN|' + MON + '|DEPRUN|' + MON);
          // B19-8 company P/L
          db.insert('Customers', { CustID: 'CUST-1901', Name: 'B19 Client', Status: 'Active' }); db.insert('Sites', { SiteID: 'SITE-1901', CustID: 'CUST-1901', Project: 'B19 site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-1901'));
          testQuote_(db, 'CAE/Q/2026/1901', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], { CustID: 'CUST-1901', SiteID: 'SITE-1901' }); var J1 = quoteToJob(db, 'CAE/Q/2026/1901');
          rc(); officeInvMake(tA, { nonce: nn(), job: J1, kind: 'quote', date: DY(P1) });
          rc(); officeBillSave(tA, { nonce: nn(), sup: 'SUP-1901', date: DY(P1), amt: 300, job: J1 }); rc(); officeBillSave(tA, { nonce: nn(), sup: 'SUP-1901', date: DY(P1), amt: 200 });
          rc(); officeExpSave(tA, { nonce: nn(), date: DY(P1), cat: 'Office', payee: 'B19 rent', amt: 500, method: 'Cash' });
          rc(); var PL = officeFaPl(tV, ''), row = function (P, m) { return P.rows.filter(function (r) { return r.mon === m; })[0]; }, p1 = row(PL, P1), p3 = row(PL, P3), mm = row(PL, MON), q1 = row(PL0, P1), q3 = row(PL0, P3), d = function (a, b, k) { return Math.round((a[k] - b[k]) * 100) / 100; };
          EQ('B19-8 company P/L (12 months to this month): last month income 1,000 − job costs 300 = 1,000 − 300, office 200 bill + 500 rent, depreciation 18,005.56, net; the capital bill (1,20,000) is not a cost (shown apart); this month loss on the sale; job list of the month; bad month refused',
            [PL.rows.length, PL.to, d(p1, q1, 'inc'), d(p1, q1, 'jobc'), d(p1, q1, 'gross'), d(p1, q1, 'off'), p1.dep, d(p1, q1, 'net'), d(p3, q3, 'cap'), d(p3, q3, 'off'), p3.dep, mm.gain, mm.dep, PL.rows.every(function (r) { return Math.abs(r.net - (r.gross - r.off - r.dep + r.gain)) < 0.006 && Math.abs(r.gross - (r.inc - r.jobc)) < 0.006; }),
              (rc(), officeFaPl(tV, P1)).jobs.filter(function (j) { return j.no === J1; }).map(function (j) { return j.inc + '-' + j.cost + '=' + j.pl; }).join(), E(function () { rc(); officeFaPl(tV, '2026-13'); })].join('|'),
            '12|' + MON + '|1000|300|700|700|18245.56|-18245.56|120000|0|1716.67|-8749.99|17435.74|true|1000-300=700|BADINPUT|month');
          // B19-9 PDF
          var kO = OB19_OPT_; OB19_OPT_ = { day: L0.today }; var sp = PDF_SPECS.Fa(db, ''); OB19_OPT_ = kO;
          var gr = sp.blocks.filter(function (x) { return x.t === 'grid'; }), rows = gr[0].rows, flat = rows.map(function (r) { return r.join(' '); }).join(' / ');
          EQ('B19-9 asset register PDF: title, class rows with their rate, the plant (cost, depreciation, book value, bill), totals; cancelled desks left out; disposed section with the loss; record no. FA-<day>, folder Fixed assets, no sign block; officeFaPdf makes it',
            [sp.blocks[0].text, /Machinery & equipment · Straight-line 12% a year/.test(flat), rows.filter(function (r) { return r[0] === A1; })[0].slice(4).join(' '), /Office desks/.test(flat), /^TOTAL/.test(rows[rows.length - 1][1]), gr[1].rows.length, gr[1].rows.filter(function (r) { return r[0] === A3; })[0][6],
              sp.docNo, sp.folder, sp.blocks[sp.blocks.length - 1].text, !!(rc(), officeFaPdf(tV)).url].join('|'),
            'FIXED ASSET REGISTER|true|1,20,000.00 4,800.00 1,15,200.00 ' + BL + '|false|true|2|-8,749.99|FA-' + L0.today + '|Fixed assets|Computer-generated document — no signature required.|true');
        } catch (e) { eq('B19 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
