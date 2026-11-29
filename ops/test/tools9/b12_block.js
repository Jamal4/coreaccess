        // ---- Batch 12 (29 Nov, harness only): B12-1 access + web list, B12-2 credit note make (checks, VAT split, retry), B12-3 the invoice owes less everywhere
        //      (list, engine, receipts, receivables, job P/L, invoice cancel refused), B12-4 credit note cancel, B12-5 damage -> debit note, B12-6 debit note cancel, B12-7 PDF + email
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b12a@t.com', 'b12v@t.com', 'b12h@t.com', 'b12s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tA = add(em[0], { AC: 2 }), tV = add(em[1], { AC: 1 }), tH = add(em[2], { AC: 3 }), tS = add(em[3], { SC: 2, PR: 3 }), N = 0, nn = function () { return 'btwelvenonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C1 = 'CUST-1201', D = '2026-11-18', X = { CustID: C1, SiteID: 'SITE-1201' };
          db.insert('Customers', [{ CustID: C1, Name: 'B12 Credit Ltd', Email: 'b12@client.com', Status: 'Active' }]);
          db.insert('Sites', { SiteID: 'SITE-1201', CustID: C1, Project: 'B12 site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-1201'));
          var Q = ['CAE/Q/2026/1201', 'CAE/Q/2026/1202', 'CAE/Q/2026/1203'], J = Q.map(function (q) { testQuote_(db, q, 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], X); return quoteToJob(db, q); });
          var INV = J.slice(0, 2).map(function (j) { rc(); return officeInvMake(tA, { nonce: nn(), job: j, kind: 'quote', date: D }).nos[0]; }), IV = function (n) { return find(db.rows('Invoices'), 'InvNo', n); };
          db.update('Invoices', IV(INV[0]), { Status: 'Sent' }); db.update('Invoices', IV(INV[1]), { Status: 'Sent' });
          rc(); officeRcSave(tA, { nonce: nn(), cust: C1, date: D, method: 'Bank transfer', ref: 'B12-1', amt: 150, alloc: [{ type: 'INV', no: INV[0], amt: 150 }] });
          var LI = function (n) { rc(); return officeArList(tA).invs.filter(function (i) { return i.no === n; })[0]; };
          // B12-1 access + web list
          EQ('B12-1 AC View may not make / cancel; SC refused; the 4 calls are on the web list and gate first',
            [E(function () { officeCnMake(tV, { nonce: nn(), inv: INV[0], date: D, amt: 10, reason: 'x' }); }), E(function () { officeDnMake(tS, { nonce: nn(), job: J[2], date: D }); }), E(function () { officeNoteCancel(tA, 'CAE/CN/2026/001', 'x'); }),
              ['officeCnMake', 'officeDnMake', 'officeNoteCancel', 'officeNotePdf'].filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all'].join('|'),
            'NOACCESS|NOACCESS|NOACCESS|all');
          // B12-2 credit note make
          var cn = function (o) { rc(); return officeCnMake(tA, Object.assign({ nonce: nn(), inv: INV[0], date: D, amt: 575, reason: 'Rate agreed lower' }, o)); };
          db.update('Invoices', IV(INV[1]), { Status: 'Draft' }); var eDraft = E(function () { cn({ inv: INV[1] }); }); db.update('Invoices', IV(INV[1]), { Status: 'Sent' });
          var bad = [E(function () { cn({ amt: 1000.01 }); }), eDraft, E(function () { cn({ reason: '' }); }), E(function () { cn({ date: '2026-11-01' }); }), E(function () { cn({ amt: -5 }); }), E(function () { cn({ inv: 'CAE/INV/2026/999' }); })];
          var nc = nn(), c1 = cn({ nonce: nc }), N1 = find(db.rows('Notes'), 'NoteNo', c1.no), c1b = cn({ nonce: nc });
          EQ('B12-2 checks (more than owed / Draft invoice / no reason / before the invoice / bad amount / no invoice); CN 575 = 500 + VAT 75 on the invoice, Draft, nonce kept; a retry = the same note',
            [bad.join(), /^CAE\/CN\/2026\/\d{3}$/.test(c1.no), N1.Kind, N1.InvNo, N1.JobNo, num(N1.Amount), num(N1.VATPct), N1.Status, N1.Nonce === nc, c1b.no === c1.no && c1b.again].join('|'),
            'OVERPAY|1000,INVSTATE|Draft,BADINPUT|reason,BADINPUT|date,BADINPUT|amount,NOTFOUND|true|CN|' + INV[0] + '|' + J[0] + '|500|0.15|Draft|true|true');
          // B12-3 the invoice owes less everywhere
          var i0 = LI(INV[0]), od = openDocs(db, 'Customer', C1).filter(function (d) { return d.no === INV[0]; })[0];
          var r1 = (rc(), officeRecvList(tA)).custs.filter(function (c) { return c.id === C1; })[0], pl = (rc(), officeJobPl(tA, J[0])).job;
          var c2 = cn({ inv: INV[1], amt: 1150, reason: 'Whole invoice credited' }), i1 = LI(INV[1]);
          EQ('B12-3 invoice: credited 575, owes 425 (office list, engine, receipt picker); receivables open 425 + 1150; job P/L income 1000 − 500 = 500; whole credit -> nothing owed, Paid; cancel refused while credited; receipt over it refused',
            [i0.cn, i0.bal, docInfo(db, 'INV', INV[0]).balance, od && od.balance, r1 && r1.open, pl.cn, pl.inc, i1.bal, IV(INV[1]).Status,
              E(function () { rc(); officeInvCancel(tH, INV[1], i1.ev, 'x'); }), E(function () { rc(); officeRcSave(tA, { nonce: nn(), cust: C1, date: D, method: 'Cash', amt: 500, alloc: [{ type: 'INV', no: INV[0], amt: 500 }] }); })].join('|'),
            '575|425|425|425|1575|500|500|0|Paid|INVCN|1150|OVERPAY|425');
          // B12-4 credit note cancel
          var x4 = [E(function () { officeNoteCancel(tA, c2.no, 'x'); }), E(function () { rc(); officeNoteCancel(tH, c2.no, ''); })];
          rc(); var k4 = officeNoteCancel(tH, c2.no, 'Issued by mistake'), N2 = find(db.rows('Notes'), 'NoteNo', c2.no);
          EQ('B12-4 cancel: AC Staff refused, reason needed; head -> Cancelled + reason, the invoice owes 1150 again (Sent); twice refused',
            [x4.join(), k4.no, N2.Status, N2.CancelReason, LI(INV[1]).bal, IV(INV[1]).Status, E(function () { rc(); officeNoteCancel(tH, c2.no, 'again'); })].join('|'),
            'NOACCESS,BADINPUT|reason|' + c2.no + '|Cancelled|Issued by mistake|1150|Sent|NOTESTATE|Cancelled');
          // B12-5 damage -> debit note
          db.update('Items', find(db.rows('Items'), 'ItemCode', 'TC-TUBE-3'), { RepairRate: 100, ReplacementCost: 1000 });
          db.ensureColumn('Damage', 'Chargeable'); var DC = 'CAE/DC/2026/1201';
          db.insert('Damage', [{ DamageID: 'DMG-1201', ChallanNo: DC, JobNo: J[2], ItemCode: 'TC-TUBE-3', QtyDamaged: 2, QtyLost: 0, Status: 'Open', Chargeable: '' },
            { DamageID: 'DMG-1202', ChallanNo: DC, JobNo: J[2], ItemCode: 'TC-TUBE-3', QtyDamaged: 0, QtyLost: 1, Status: 'Open', Chargeable: '' },
            { DamageID: 'DMG-1203', ChallanNo: DC, JobNo: J[2], ItemCode: 'TC-TUBE-3', QtyDamaged: 1, QtyLost: 0, Status: 'Open', Chargeable: '' }]);
          var g0 = (rc(), officeArList(tV)).dmg.filter(function (g) { return g.job === J[2]; })[0], DM = function (id) { return find(db.rows('Damage'), 'DamageID', id); };
          var dn = function (o) { rc(); return officeDnMake(tA, Object.assign({ nonce: nn(), job: J[2], date: D, ch: { 'DMG-1201': 'Yes', 'DMG-1202': 'Yes', 'DMG-1203': 'No' } }, o)); };
          var b5 = [E(function () { dn({ ch: { 'DMG-1201': 'No' } }); }), E(function () { dn({ ch: { 'DMG-9999': 'Yes' } }); }), E(function () { dn({ ch: { 'DMG-1201': 'Maybe' } }); }), E(function () { dn({ job: J[0] }); }), E(function () { dn({ date: '2030-01-01' }); })];
          var nd = nn(), d1 = dn({ nonce: nd }), ND = find(db.rows('Notes'), 'NoteNo', d1.no), d1b = dn({ nonce: nd }), g1 = (rc(), officeArList(tA)), nt = g1.nts.filter(function (n) { return n.no === d1.no; })[0];
          EQ('B12-5 damage list (3 rows, amounts 200 / 1000 / 100); checks (nothing Yes / not its row / bad value / no damage / future); DN = 2 × 100 + 1 × 1000 = 1200 + VAT, rows Charged, No row Waived; retry same; list: DN owed, job gone',
            [g0 && g0.rows.length, g0 && g0.rows.map(function (r) { return r.amt; }).join('/'), b5.join(), /^CAE\/DN\/2026\/\d{3}$/.test(d1.no), num(ND.Amount), ND.Nonce === nd, DM('DMG-1201').Status + '/' + DM('DMG-1201').DNNo,
              DM('DMG-1203').Status, d1b.no === d1.no && d1b.again, nt && nt.kind, nt && nt.bal, g1.dmg.filter(function (g) { return g.job === J[2]; }).length].join('|'),
            '3|200/1000/100|BADINPUT|charge (nothing marked Yes),BADINPUT|charge DMG-9999,BADINPUT|charge DMG-1201,NOTHING,BADINPUT|date|true|1200|true|Charged/' + d1.no + '|Waived|true|DN|1380|0');
          // B12-6 debit note cancel
          rc(); var mr = officeRcSave(tA, { nonce: nn(), cust: C1, date: D, method: 'Bank transfer', ref: 'B12-6', amt: 100, alloc: [{ type: 'DN', no: d1.no, amt: 100 }] });
          var x6 = E(function () { rc(); officeNoteCancel(tH, d1.no, 'x'); }); rc(); officeRcCancel(tH, mr.id, 'test');
          rc(); officeNoteCancel(tH, d1.no, 'Client repaired it'); var g6 = (rc(), officeArList(tA)).dmg.filter(function (g) { return g.job === J[2]; })[0];
          EQ('B12-6 DN with money on it: refused; after the receipt is cancelled: Cancelled, its rows Open again with no note (the Waived one stays), listed again',
            [x6, find(db.rows('Notes'), 'NoteNo', d1.no).Status, DM('DMG-1201').Status + '/' + (DM('DMG-1201').DNNo || '-'), DM('DMG-1202').Status, DM('DMG-1203').Status, g6 && g6.rows.length].join('|'),
            'NOTEPAID|100|Cancelled|Open/-|Open|Waived|2');
          // B12-7 PDF + email
          var sp = PDF_SPECS.Note(db, c1.no), sent = [], kQ = QF3_STUB_;
          QF3_STUB_ = { mail: { aliases: function () { return []; }, me: function () { return 'ops@test'; }, user: function () { return ''; }, name: function () { return 'x.pdf'; }, blob: function (u) { return { url: u }; }, send: function (to, s, b) { sent.push([to, s.split(' — ')[0], /our credit note/.test(b)].join('~')); } } };
          try { rc(); var m7 = officeDocEmail(tA, 'Note', c1.no, {}); } finally { QF3_STUB_ = kQ; }
          EQ('B12-7 CN PDF (title, original invoice, no sign block of ours); PDF made; emailed to the client on file as "Credit note", Draft -> Sent; a cancelled note: no PDF',
            [sp.blocks[0].text, sp.blocks[1].rows[2][3], sp.blocks[sp.blocks.length - 1].text, !!(rc(), officeNotePdf(tA, c1.no)).url, sent[0], m7.st, find(db.rows('Notes'), 'NoteNo', c1.no).Status,
              E(function () { officeNotePdf(tA, c2.no); })].join('|'),
            'CREDIT NOTE|' + INV[0] + '|Computer-generated document — no signature required.|true|b12@client.com~Credit note ' + c1.no + '~true|Sent|Sent|INVSTATE|Cancelled');
        } catch (e) { eq('B12 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
