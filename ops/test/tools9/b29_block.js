        // ---- Batch 29 (4 Dec, harness only): B29-1 debit-note PDF prints the stored rate, B29-2 depreciation month kept as text (old Date cells read back), B29-3 expenses By day fits A4
        (function () { var J = JSON.stringify;
          // B29-1
          var IT = 'TC-TUBE-3', itR = function () { return find(db.rows('Items'), 'ItemCode', IT); }, keep = { RepairRate: itR().RepairRate, ReplacementCost: itR().ReplacementCost };
          db.update('Items', itR(), { RepairRate: 100, ReplacementCost: 1000 }); db.ensureColumn('Damage', 'Chargeable');
          var job = db.rows('Jobs').filter(function (j) { return !blank(j.CustID) && !db.rows('Damage').some(function (d) { return d.JobNo === j.JobNo && d.Status === 'Open'; }); })[0].JobNo;
          db.insert('Damage', [{ DamageID: 'DMG-2901', ChallanNo: 'CAE/DC/2026/2901', JobNo: job, ItemCode: IT, QtyDamaged: 2, QtyLost: 0, Status: 'Open', Chargeable: 'Yes' },
            { DamageID: 'DMG-2902', ChallanNo: 'CAE/DC/2026/2901', JobNo: job, ItemCode: IT, QtyDamaged: 0, QtyLost: 1, Status: 'Open', Chargeable: 'Yes' }]);
          var no = damageToDebitNote(db, job, {}), DM = function (id) { return find(db.rows('Damage'), 'DamageID', id); }, G = function () { var g = specNote(db, no).blocks.filter(function (b) { return b.t === 'grid'; })[0]; return g.rows.map(function (r) { return r.slice(-2).join('/'); }).join(';'); };
          var st = [DM('DMG-2901').DNRepairRate, DM('DMG-2901').DNLossRate, DM('DMG-2902').DNRepairRate, DM('DMG-2902').DNLossRate].join(',');
          var g1 = G(); db.update('Items', itR(), { RepairRate: 0, ReplacementCost: 0 }); var g2 = G();
          db.update('Damage', DM('DMG-2901'), { DNRepairRate: '' }); db.update('Damage', DM('DMG-2902'), { DNLossRate: '' }); var g3 = (function (g) { return g.rows.length + ' line ' + g.rows[0][g.rows[0].length - 1]; })(specNote(db, no).blocks.filter(function (b) { return b.t === 'grid'; })[0]); // an older note (no stored rates), item rates changed since
          db.update('Items', itR(), { RepairRate: 100, ReplacementCost: 1000 }); var g4 = G();
          eq('B29-1 debit note keeps its rates on the damage rows (100 repair, 1000 lost); the PDF prints them after the item rates go to 0; an older note with changed rates prints one line = its stored amount; older note, same rates: the lines',
            [st, num(find(db.rows('Notes'), 'NoteNo', no).Amount), g1, g2, g3, g4].join('|'), '100,,,1000|1200|100.00/200.00;1,000.00/1,000.00|100.00/200.00;1,000.00/1,000.00|1 line 1,200.00|100.00/200.00;1,000.00/1,000.00');
          db.update('Items', itR(), keep);
          // B29-2
          var DT = new Date(2026, 11, 1), RID = 'DEP-2026-12-97';
          db.insert('DepLines', [{ RunID: RID, Month: DT, AssetID: 'FA-MCH-2901', Amount: 50, NBVOpen: 1000, NBVClose: 950, Months: 1 }]);
          db.insert('DepRuns', { RunID: RID, Month: DT, Total: 50, Assets: 1, Status: 'Posted', MadeBy: 'b29', MadeAt: new Date(), UndoneBy: '', UndoReason: '' });
          var R = oB19Runs_(db), A = oB19Acc_(db, R), ln = (A['FA-MCH-2901'] || { lines: [] }).lines[0] || {};
          eq('B29-2 month cell: a Date the sheet made reads back as 2026-12 (run, line, latest month), text as written (quoted / plain); runs are written with the text mark',
            [oB19MV_(DT), oB19MV_("'2026-11"), oB19MV_('2026-10'), oB19MV_(''), oUncell_(R.P[RID].Month) !== '' && oB19MV_(R.P[RID].Month), ln.mon, R.last >= '2026-12',
              /Month: oQCell_\(month\)[\s\S]*Month: oQCell_\(month\)/.test(String(officeFaRun.officeRaw_ || officeFaRun))].join('|'), '2026-12|2026-11|2026-10||2026-12|2026-12|true|true');
          db.update('DepRuns', find(db.rows('DepRuns'), 'RunID', RID), { Status: 'Undone' });
          // B29-3
          var ex = db.rows('Expenses').filter(function (e) { return OB17_ID_.test(String(e.ExpID)) && oB17St_(e) === 'Confirmed'; })[0], k3 = OB17_OPT_;
          OB17_OPT_ = { month: oDay_(ex.ExpDate).slice(0, 7) }; var sp = specExp_(db); OB17_OPT_ = k3;
          var gs = sp.blocks.filter(function (b) { return b.t === 'grid'; }), bd = gs[gs.length - 1], w = function (g) { return g.cols.reduce(function (a, c) { return a + c.w; }, 0); }, dt = bd.rows.filter(function (r) { return /^Day total/.test(r[3]); });
          eq('B29-3 expenses month PDF: By day is 482 pt wide (the A4 body; By category too), 7 pt with tight padding, Date ≥ 50 and No. ≥ 46, day totals under Payee',
            [w(bd), BODY_W, w(gs[0]) === BODY_W, bd.size, J(bd.pad), bd.cols[0].w >= 50 && bd.cols[1].w >= 46, dt.length > 0, dt.every(function (r) { return r[4] === '' && r[6] !== ''; })].join('|'), '482|482|true|7|[3,3,3,3]|true|true|true');
        })();
