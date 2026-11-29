        // ---- Batch 13 (29 Nov, harness only): B13-1 access + web list, B13-2 outgoing cheque cleared, B13-3 edit a vendor, B13-4 deactivate / active again
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b13a@t.com', 'b13v@t.com', 'b13p@t.com', 'b13s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tA = add(em[0], { AC: 2 }), tV = add(em[1], { AC: 1 }), tP = add(em[2], { PR: 2 }), tS = add(em[3], { SC: 3 }), N = 0, nn = function () { return 'bthirteennonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var D = '2026-11-20', V1 = 'SUP-1301', V2 = 'SUP-1302', SP = function (id) { return find(db.rows('Suppliers'), 'SupID', id); }, LS = function (id) { rc(); return officeAcList(tA).sups.filter(function (s) { return s.id === id; })[0]; };
          db.insert('Suppliers', [{ SupID: V1, Name: 'B13 Steel Ltd', Phone: '0171', Status: 'Active' }, { SupID: V2, Name: 'B13 Pipe Co', Status: 'Active' }]);
          // B13-1 access + web list
          EQ('B13-1 AC View may not clear / edit / deactivate; SC refused; the 3 calls are on the web list and gate first',
            [E(function () { officePayCleared(tV, 'CAE/PV/2026/001'); }), E(function () { officeSupSave(tV, { id: V1, ev: 1, name: 'x' }); }), E(function () { officeSupActive(tS, V1, 1, false); }),
              ['officePayCleared', 'officeSupSave', 'officeSupActive'].filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all'].join('|'),
            'NOACCESS|NOACCESS|NOACCESS|all');
          // B13-2 outgoing cheque cleared
          var pay = function (m, ref) { rc(); return officePaySave(tA, { nonce: nn(), mode: 'direct', sup: V1, date: D, method: m, ref: ref, bank: 'City', amt: 1000, notes: 'B13 ' + m }).id; };
          var pC = pay('Cheque', 'CHQ-1'), pO = pay('Pay order', 'PO-1'), pB = pay('Bank transfer', 'TT-1'), PY = function (id) { return find(db.rows('Payments'), 'PayID', id); };
          var x2 = [E(function () { officePayCleared(tP, pC); }), E(function () { rc(); officePayCleared(tA, pB); }), E(function () { rc(); officePayCleared(tA, 'CAE/MR/2026/001'); })];
          rc(); var c2 = officePayCleared(tA, pC); rc(); officePayCleared(tA, pO); var l2 = (rc(), officeAcList(tA)).pays.filter(function (p) { return p.id === pC; })[0];
          EQ('B13-2 PR may not; bank transfer has no cheque; a receipt is not a supplier payment; cheque + pay order -> Cleared (list says so, still counts); twice refused',
            [x2.join(), c2.st, PY(pC).ChequeStatus, PY(pO).ChequeStatus, l2.st, l2.al.length, E(function () { rc(); officePayCleared(tA, pC); })].join('|'),
            'NOACCESS,PAYSTATE|NA,NOTFOUND|Cleared|Cleared|Cleared|Cleared|1|PAYSTATE|Cleared');
          // B13-3 edit a vendor
          var s1 = LS(V1), ed = function (o, t) { rc(); return officeSupSave(t || tP, Object.assign({ id: V1, ev: s1.ev, name: 'B13 Steel Limited', phone: '01711', email: 'acc@steel.test', addr: 'Tongi', bin: '000123456', contact: 'Mr Rahim', terms: '30 days' }, o)); };
          var x3 = [E(function () { ed({ ev: 5 }); }), E(function () { ed({ name: ' ' }); }), E(function () { ed({ email: 'not-an-email' }); }), E(function () { ed({ name: 'b13  pipe co' }); }), E(function () { ed({ id: 'SUP-9999' }); })];
          var r3 = ed({}), S1 = SP(V1), l3 = LS(V1), nv = oChVendorMake_(db, { Name: 'B13 STEEL limited', Phone: '1', Address: 'x' });
          EQ('B13-3 edit: stale / no name / bad email / another vendor\'s name / unknown refused; PR 2 saves every field (list shows them, new ev); New vendor by that name = this vendor',
            [x3.join(), r3.id, [S1.Name, S1.Phone, S1.Email, S1.Address, S1.BIN, S1.ContactPerson, S1.Terms, S1.Status].join('/'), [l3.name, l3.email, l3.bin, l3.contact, l3.terms].join('/'), l3.ev === r3.ev && r3.ev !== s1.ev, nv].join('|'),
            'STALE,BADINPUT|vendor name,BADINPUT|email,DUPNAME|' + V2 + ',NOTFOUND|' + V1 + '|B13 Steel Limited/01711/acc@steel.test/Tongi/000123456/Mr Rahim/30 days/Active|B13 Steel Limited/acc@steel.test/000123456/Mr Rahim/30 days|true|' + V1);
          // B13-4 deactivate / active again (V2)
          var off = function (on) { var s = LS(V2); rc(); return officeSupActive(tP, V2, s.ev, on); };
          rc(); var b4 = officeBillSave(tA, { nonce: nn(), sup: V2, date: D, amt: 500, notes: 'B13 owed' }); var e4a = E(function () { off(false); });
          rc(); officeBillCancel(tA, b4.id, b4.ev, 'test');
          var hasPO = db.hasTab('POs'); if (!hasPO) db.ensureColumn('POs', 'PONo');
          db.insert('POs', { PONo: 'CAE/PO/2026/1301', SupID: V2, Status: 'Sent' }); var e4b = E(function () { off(false); }); db.update('POs', find(db.rows('POs'), 'PONo', 'CAE/PO/2026/1301'), { Status: 'Received' });
          if (!db.hasTab('RFQs')) db.ensureColumn('RFQs', 'RFQNo'); db.ensureColumn('RFQs', 'Sups'); db.insert('RFQs', { RFQNo: 'CAE/RFQ/2026/1301', Sups: 'SUP-0001 ' + V2, Status: 'Sent' }); var e4d = E(function () { off(false); }); db.update('RFQs', find(db.rows('RFQs'), 'RFQNo', 'CAE/RFQ/2026/1301'), { Status: 'Awarded' });
          db.insert('Challans', { ChallanNo: 'CAE/DC/2026/1301', Kind: 'Delivery', Status: 'Posted', ChallanDate: oDayCell_(D), JobNo: 'CAE/J/2026/1301', MatSource: 'Vendor', SupID: V2 });
          db.insert('ChallanLines', { LineID: 'CL-1301', ChallanNo: 'CAE/DC/2026/1301', ItemCode: 'TC-TUBE-3', Qty: 5 }); var e4c = E(function () { off(false); }); db.insert('Jobs', { JobNo: 'CAE/J/2026/1301', Status: 'Closed' }); var e4e = E(function () { off(false); }); if (e4e === 'ok') off(true); db.update('Jobs', find(db.rows('Jobs'), 'JobNo', 'CAE/J/2026/1301'), { Status: 'On hire' }); var e4f = E(function () { off(false); });
          db.insert('Challans', { ChallanNo: 'CAE/DC/2026/1302', Kind: 'Return', Status: 'Posted', ChallanDate: oDayCell_(D), JobNo: 'CAE/J/2026/1301', MatSource: 'Vendor', SupID: V2 });
          db.insert('ChallanLines', { LineID: 'CL-1302', ChallanNo: 'CAE/DC/2026/1302', ItemCode: 'TC-TUBE-3', Qty: 5 });
          var r4 = off(false), st4 = SP(V2).Status, l4 = LS(V2), x4 = [E(function () { rc(); officeBillSave(tA, { nonce: nn(), sup: V2, date: D, amt: 10 }); }), E(function () { rc(); officePaySave(tA, { nonce: nn(), mode: 'direct', sup: V2, date: D, method: 'Cash', amt: 10, notes: 'x' }); }),
            E(function () { oChVendorMake_(db, { Name: 'B13 Pipe Co', Phone: '1', Address: 'x' }); })];
          var r4b = off(true);
          EQ('B13-4 deactivate refused while owed / PO or RFQ open / its items on a site of an open job (a closed job does not count); then Inactive (list off, no new bill / payment / New vendor by its name); active again',
            [e4a, e4b, e4d, e4c, e4e === 'ok' ? 'closed-ok' : e4e, e4f, r4.off, st4, l4.off, x4.join(), r4b.off, SP(V2).Status, !!LS(V2).off].join('|'),
            'SUPOWED|500|SUPPO|CAE/PO/2026/1301|SUPPO|CAE/RFQ/2026/1301|SUPOUT|CAE/J/2026/1301|closed-ok|SUPOUT|CAE/J/2026/1301|true|Inactive|true|BADINPUT|supplier,BADINPUT|supplier,BADINPUT|vendor (inactive)|false|Active|false');
        } catch (e) { eq('B13 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
