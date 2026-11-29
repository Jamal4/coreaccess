        // ---- Batch 14 (29 Nov, harness only): B14-1 access + web list, B14-2 list + view, B14-3 status, B14-4 settlement + close (billing, money owed -> credit note),
        //      B14-5 items on site + damage written off, drafts never
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b14p@t.com', 'b14v@t.com', 'b14h@t.com', 'b14y@t.com', 'b14a@t.com', 'b14q@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tP = add(em[0], { PS: 2 }), tV = add(em[1], { PS: 1 }), tH = add(em[2], { AC: 3, PS: 2 }), tY = add(em[3], { YW: 2 }), tA = add(em[4], { AC: 2 }), tQ = add(em[5], { PS: 3 }), N = 0, nn = function () { return 'bfourteennonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C1 = 'CUST-1401', X = { CustID: C1, SiteID: 'SITE-1401' }, JR = function (n) { return find(db.rows('Jobs'), 'JobNo', n); };
          db.insert('Customers', [{ CustID: C1, Name: 'B14 Jobs Ltd', Email: 'b14@client.com', Status: 'Active' }]);
          db.insert('Sites', { SiteID: 'SITE-1401', CustID: C1, Project: 'B14 tower', Address: 'Gulshan' }); var SL = ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-1401'));
          var Q = ['CAE/Q/2026/1401', 'CAE/Q/2026/1402', 'CAE/Q/2026/1403'];
          testQuote_(db, Q[0], 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 90]], X); testQuote_(db, Q[1], 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], X); testQuote_(db, Q[2], 'Rental', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 5, 1, 50]], X);
          var J = Q.map(function (q) { return quoteToJob(db, q); });
          var top = function (c, q) { return { ItemCode: c, Qty: Math.max(0, -stockAt(db, c, LOC.YARD)) + q }; }; postOpeningStock(db, [top('RL-STD-20', 30), top('TC-TUBE-3', 30)], new Date(2026, 8, 1));
          postChallan(db, createChallan(db, { jobNo: J[0], date: '01-Oct-2026', lines: [{ itemCode: 'RL-STD-20', qty: 10 }] }));
          postChallan(db, createChallan(db, { jobNo: J[2], date: '01-Nov-2026', lines: [{ itemCode: 'TC-TUBE-3', qty: 5 }] }));
          var G = function (t, n) { rc(); return officeJobGet(t, n); }, LS = function (t) { rc(); return officeJobList(t); };
          // B14-1 access + web list
          EQ('B14-1 yard refused; PS View sees, may not change status; PS Staff may not close; the 4 calls are on the web list and gate first',
            [E(function () { LS(tY); }), E(function () { LS(tV); }), E(function () { officeJobStatus(tV, { no: J[1], ev: 1, st: 'Mobilising' }); }), E(function () { officeJobClose(tP, { no: J[1], ev: 1 }); }),
              ['officeJobList', 'officeJobGet', 'officeJobStatus', 'officeJobClose'].filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all'].join('|'),
            'NOACCESS|ok|NOACCESS|NOACCESS|all');
          // B14-2 list + view
          var lp = LS(tP), lh = LS(tH), r0 = function (l) { return l.jobs.filter(function (j) { return j.no === J[0]; })[0]; }, v0 = G(tH, J[0]), vp = G(tP, J[0]);
          EQ('B14-2 list: rental on hire 10 out, no money for PS, owed for AC; view: on site 10 ours, settlement open (items, billing), PS sees no amounts / invoices',
            [r0(lp).st, r0(lp).out, 'owed' in r0(lp), lp.money, r0(lh).owed, lh.can.close, lp.can.st, v0.onsite.length + ':' + v0.onsite[0].qty, v0.set.open.join(), JSON.stringify(vp.set).indexOf('Tk ') < 0, 'invs' in vp, v0.job.start].join('|'),
            'On hire|10|false|false|0|true|true|1:10|bill,items|true|false|2026-10-01');
          // B14-3 status
          var ST = function (t, n, st, d, ev) { rc(); return officeJobStatus(t, { no: n, ev: ev == null ? G(t, n).job.ev : ev, st: st, date: d }); };
          var s1 = ST(tP, J[1], 'Mobilising'), x3 = [E(function () { ST(tP, J[0], 'Awaiting order'); }), E(function () { ST(tP, J[0], 'Completed'); }), E(function () { ST(tP, J[0], 'Off-hire'); }), E(function () { ST(tP, J[0], 'Closed'); }), E(function () { ST(tP, J[0], 'Off-hire', '2026-11-15', 7); })];
          var s2 = ST(tP, J[0], 'Off-hire', '2026-11-15'), oh = db.rows('OffHire').filter(function (h) { return h.JobNo === J[0]; }), oh1 = oh.length + ':' + oh[0].Scope + ':' + oDay_(oh[0].OffHireDate), e3 = E(function () { ST(tP, J[0], 'Completed'); });
          var s3 = ST(tP, J[0], 'On hire'), oh2 = db.rows('OffHire').filter(function (h) { return h.JobNo === J[0]; }).map(function (h) { return h.Scope; }).join();
          EQ('B14-3 Sale -> Mobilising; delivered: no Awaiting; hire job: Completed only after Off-hire, Off-hire needs its date, Closed not by hand, old ev STALE; Off-hire -> notice Full + status; Completed with 10 on site refused; back On hire -> notice Withdrawn',
            [s1.st, JR(J[1]).Status, x3.join(), s2.st, oh1, e3, s3.st, oh2].join('|'),
            'Mobilising|Mobilising|DELIVERED,HIREON,BADINPUT|off-hire date,BADINPUT|status,STALE|Off-hire|1:Full:2026-11-15|ITEMSOUT|10|On hire|Withdrawn');
          // B14-4 settlement + close: return all, off-hire, billing, money owed
          var rt = createChallan(db, { jobNo: J[0], kind: 'Return', date: '10-Nov-2026', lines: [{ itemCode: 'RL-STD-20', qty: 10, qtyGood: 10 }] }); postChallan(db, rt);
          ST(tP, J[0], 'Off-hire', '2026-11-10'); var nInv = db.rows('Invoices').length, v4 = G(tH, J[0]), bill = v4.set.items.filter(function (x) { return x.k === 'bill'; })[0], dry = db.rows('Invoices').length === nInv;
          var c0 = E(function () { rc(); officeJobClose(tH, { no: J[0], ev: v4.job.ev }); }), c1 = E(function () { rc(); officeJobClose(tQ, { no: J[0], ev: v4.job.ev, wo: { bill: 'Agreed lump sum' } }); });
          rc(); var made = officeInvMake(tA, { nonce: nn(), job: J[0], kind: 'hire', date: v4.today }).nos; made.forEach(function (n) { db.update('Invoices', find(db.rows('Invoices'), 'InvNo', n), { Status: 'Sent' }); });
          var v5 = G(tH, J[0]), owe = v5.job.owed, c2 = E(function () { rc(); officeJobClose(tH, { no: J[0], ev: v5.job.ev, wo: { owed: ' ' } }); });
          rc(); var k4 = officeJobClose(tH, { no: J[0], ev: v5.job.ev, wo: { owed: 'Client discount at handover' } }), JC = JR(J[0]), cns = db.rows('Notes').filter(function (n) { return n.JobNo === J[0] && n.Kind === 'CN'; });
          var bal = made.map(function (n) { return docInfo(db, 'INV', n).balance; }).join(), v6 = G(tH, J[0]);
          EQ('B14-4 hire to its end not invoiced -> billing open (the dry run writes nothing); nothing written off -> OPEN; PS Head may not write off money; invoiced -> only money owed; blank reason refused; close -> a credit note per invoice (owes 0), Closed + by + notes; read only after',
            [bill.open, /not fully invoiced/.test(bill.d[0]), dry, c0, c1, made.length > 0, v5.set.open.join(), owe > 0, c2, k4.done.join(), JC.Status, oDay_(JC.ClosedOn), JC.ClosedBy, JC.CloseNotes, cns.length === made.length, bal,
              E(function () { rc(); officeJobClose(tH, { no: J[0], ev: v6.job.ev }); }), E(function () { ST(tP, J[0], 'On hire', null, v6.job.ev); }), v6.can.st + ':' + v6.can.close].join('|'),
            'true|true|true|OPEN|bill|WOMONEY|bill|true|owed|true|BADINPUT|reason (Money owed)|owed|Closed|' + v4.today + '|b14h|Money owed: Client discount at handover|true|' + made.map(function () { return 0; }).join() + '|CLOSED|Closed|CLOSED|Closed|false:false');
          // B14-5 items on site + damage written off; drafts never
          db.insert('Damage', { DamageID: 'DMG-1401', ChallanNo: 'CAE/DC/2026/1401', JobNo: J[2], ItemCode: 'TC-TUBE-3', QtyDamaged: 1, QtyLost: 0, Status: 'Open' });
          var dr = createChallan(db, { jobNo: J[2], date: '18-Nov-2026', lines: [{ itemCode: 'TC-TUBE-3', qty: 1 }] }), v7 = G(tH, J[2]), wo = { bill: 'Not billed: trial', items: 'Lost on site, client paid cash', damage: 'Waived' };
          var c5 = E(function () { rc(); officeJobClose(tH, { no: J[2], ev: v7.job.ev, wo: Object.assign({ drafts: 'x' }, wo) }); });
          db.update('Challans', find(db.rows('Challans'), 'ChallanNo', dr), { Status: 'Cancelled' }); var v8 = G(tH, J[2]);
          rc(); var k5 = officeJobClose(tH, { no: J[2], ev: v8.job.ev, wo: wo }), wm = db.rows('StockMoves').filter(function (m) { return m.RefType === 'Write-off' && m.RefNo === J[2]; });
          EQ('B14-5 a Draft challan blocks (never written off); then items + damage + billing written off: 5 tubes site -> Lost (Write-off), site holds 0, damage Waived (not charged), job Closed',
            [c5, v8.set.open.join(), k5.done.join(), wm.length + ':' + num(wm[0].Qty) + ':' + wm[0].FromLoc + '>' + wm[0].ToLoc, stockAt(db, 'TC-TUBE-3', SL), find(db.rows('Damage'), 'DamageID', 'DMG-1401').Status, JR(J[2]).Status, G(tH, J[2]).onsite.length].join('|'),
            'OPEN|drafts|bill,items,damage|damage,items,bill|1:5:' + SL + '>LOC-LOST|0|Waived|Closed|0');
        } catch (e) { eq('B14 block threw after ' + LAST, String(e && e.stack || e).slice(0, 600), ''); } })();
