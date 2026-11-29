        // ---- Batch 17 (29 Nov, harness only): B17-1 access + web list, B17-2 record (VAT / no VAT, cash, job / Office, photo, retry), B17-3 cancel,
        //      B17-4 recurring -> drafts -> confirm / skip, B17-5 site claims from the office, B17-6 job P/L + sums leave drafts / cancelled out, B17-7 monthly PDF
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }, kd = OSG_DRV_, ka = OEXPIC_ADD_; try {
          var em = ['b17a@t.com', 'b17v@t.com', 'b17h@t.com', 'b17s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); e5.cdel('OSG_N:' + e); }); };
          var tA = add(em[0], { AC: 2 }), tV = add(em[1], { AC: 1 }), tH = add(em[2], { AC: 3 }), tS = add(em[3], { SC: 3, PR: 3 }), N = 0, nn = function () { return 'bseventeennonce' + (100000000000 + (++N)); };
          var RND = function (x) { return Math.round(x * 100) / 100; }, E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var files = {}, nf = 0, B64 = function (b) { return Utilities.base64Encode(b); }, be = function (n) { return [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]; };
          var png = function (w, h) { var d = [120, 1]; return [137, 80, 78, 71, 13, 10, 26, 10].concat(be(13), [73, 72, 68, 82], be(w), be(h), [8, 6, 0, 0, 0], [1, 2, 3, 4], be(d.length), [73, 68, 65, 84], d, [5, 6, 7, 8], be(0), [73, 69, 78, 68], [174, 66, 96, 130]); };
          OSG_DRV_ = { file: function (id) { return files[id] || null; }, info: function (id) { var f = files[id]; return f ? { size: f.b.length, mime: f.m, name: f.n } : null; }, blob: function () { return null; },
            b64: function (id) { var f = files[id]; return f ? B64(f.b) : null; }, add: function () { throw new Error('not here'); }, bin: function () { return true; }, decodes: function () { return true; } };
          OEXPIC_ADD_ = function (d, name, mime, bytes) { var id = 'EXPRECEIPT' + ('0000000000' + (++nf)).slice(-10) + 'x'; files[id] = { b: bytes, m: mime, n: name }; return id; };
          var X = { CustID: 'CUST-1701', SiteID: 'SITE-1701' }; db.insert('Customers', { CustID: 'CUST-1701', Name: 'B17 Client Ltd', Status: 'Active' });
          db.insert('Sites', { SiteID: 'SITE-1701', CustID: 'CUST-1701', Project: 'B17 site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-1701'));
          testQuote_(db, 'CAE/Q/2026/1701', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], X); var J = quoteToJob(db, 'CAE/Q/2026/1701');
          var L0 = (rc(), officeExpList(tA)), today = L0.today, mon = today.slice(0, 7), t0 = oQDn_(today), DY = function (k) { return oQDay_(t0 + k); }, EX = function (id) { return find(db.rows('Expenses'), 'ExpID', id); };
          var LS = function (t) { rc(); return officeExpList(t || tA); }, ONE = function (id, t) { return LS(t).exps.filter(function (e) { return e.id === id; })[0]; };
          // B17-1 access + web list
          var API = ['officeExpList', 'officeExpSave', 'officeExpConfirm', 'officeExpCancel', 'officeExpPicPut', 'officeExpClaim', 'officeRecSave', 'officeRecRun', 'officeExpPdf'];
          EQ('B17-1 AC View sees (no record / head), SC + PR refused, View may not record / add recurring / approve a claim; every call is on the web list and gates first',
            [LS(tV).can.rec, LS(tV).can.head, LS(tA).can.rec, LS(tH).can.head, E(function () { officeExpList(tS); }), E(function () { rc(); officeExpSave(tV, { nonce: nn() }); }), E(function () { rc(); officeRecSave(tV, { nonce: nn() }); }),
              E(function () { rc(); officeExpClaim(tV, 'CL-x', { ok: false, note: 'x' }); }), E(function () { rc(); officeExpPdf(tS, mon); }),
              API.filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all', L0.cats.join(), L0.methods.join()].join('|'),
            'false|false|true|true|NOACCESS|NOACCESS|NOACCESS|NOACCESS|NOACCESS|all|' + IE_CATS_.join() + '|Bank transfer,Cheque,Pay order,Cash');
          // B17-2 record
          var SV = function (o, t) { rc(); return officeExpSave(t || tA, Object.assign({ nonce: nn(), date: DY(-1), cat: 'Transport', payee: 'Truck owner', amt: 1150, vat: 150, method: 'Bank transfer', ref: 'TT-1', job: J, notes: 'B17 lorry' }, o)); };
          var x2 = [E(function () { SV({ cat: 'Food' }); }), E(function () { SV({ payee: ' ' }); }), E(function () { SV({ amt: 0 }); }), E(function () { SV({ vat: 1150 }); }), E(function () { SV({ method: 'Barter' }); }),
            E(function () { SV({ method: 'Cheque', ref: '' }); }), E(function () { SV({ date: DY(1) }); }), E(function () { SV({ job: 'CAE/J/2026/999' }); }), E(function () { SV({ pic: 'NOTOURSxxxxxxxxxxxxxxxx' }); })];
          var nc = nn(), e1 = SV({ nonce: nc }), e1b = SV({ nonce: nc }), R1 = EX(e1.id);
          rc(); var pic = officeExpPicPut(tA, B64(png(40, 40))).id, e2 = SV({ cat: 'Office', payee: 'Tea stall', amt: 300, vat: 0, method: 'Cash', ref: '', job: '', pic: pic, notes: '' }), R2 = EX(e2.id), o2 = ONE(e2.id, tV);
          EQ('B17-2 bad category / no payee / 0 / VAT ≥ total / bad method / cheque without no. / future date / unknown job / a photo not uploaded here refused; VAT expense = Amount before VAT + VAT; retry = same expense; cash to the office with a photo (View sees it)',
            [x2.join(), e1b.id === e1.id && !!e1b.again, [R1.Amount, R1.VAT, R1.Status, R1.JobNo, R1.Method, R1.Category].join('/'), [R2.Amount, R2.VAT, R2.Method, R2.JobNo === '', R2.ReceiptPhoto === pic].join('/'),
              [o2.tot, o2.st, o2.pic === pic, o2.job === ''].join('/'), E(function () { rc(); officeExpPicPut(tV, B64(png(40, 40))); })].join('|'),
            'BADINPUT|category,BADINPUT|payee,BADINPUT|amount,BADINPUT|VAT,BADINPUT|method,BADINPUT|reference no.,BADINPUT|date,BADINPUT|job,BADINPUT|photo|true|1000/150/Confirmed/' + J + '/Bank transfer/Transport|300/0/Cash/true/true|300/Confirmed/true/true|NOACCESS');
          // B17-3 cancel
          var o3 = ONE(e2.id), x3 = [E(function () { rc(); officeExpCancel(tA, e2.id, o3.ev, 'wrong'); }), E(function () { rc(); officeExpCancel(tH, e2.id, 5, 'wrong'); }), E(function () { rc(); officeExpCancel(tH, e2.id, o3.ev, ' '); })];
          rc(); officeExpCancel(tH, e2.id, o3.ev, 'entered twice'); var R3 = EX(e2.id), o3b = ONE(e2.id);
          EQ('B17-3 cancel a confirmed expense: AC 2 refused (head only), stale / no reason refused; then Cancelled, Amount blank (no sum counts it), the amount kept in AmountOff; twice refused',
            [x3.join(), R3.Status, R3.Amount === '', R3.AmountOff, R3.CancelReason, o3b.st, o3b.amt, E(function () { rc(); officeExpCancel(tH, e2.id, o3b.ev, 'again'); })].join('|'),
            'NOACCESS,STALE,BADINPUT|reason|Cancelled|true|300|entered twice|Cancelled|300|EXPSTATE|Cancelled');
          // B17-4 recurring
          var RS = function (o) { rc(); return officeRecSave(tA, Object.assign({ nonce: nn(), payee: 'Landlord', cat: 'Office', amt: 50000, vat: 0, method: 'Bank transfer', job: '', day: 31, from: oB17MonAdd_(mon, -2), notes: 'Office rent' }, o)); };
          var x4 = [E(function () { RS({ day: 0 }); }), E(function () { RS({ day: 2.5 }); }), E(function () { RS({ from: oB17MonAdd_(mon, -12) }); }), E(function () { RS({ from: '2026-13' }); })];
          var rn = nn(), r1 = RS({ nonce: rn }), r1b = RS({ nonce: rn }), rB = RS({ payee: 'ISP', cat: 'Utilities', amt: 2300, vat: 300, day: 5, from: mon, notes: 'Internet' });
          var l4 = LS(), due4 = l4.due; rc(); var run = officeRecRun(tA).made, rr = (rc(), officeRecRun(tA)).made, D4 = run.map(EX), l4b = LS();
          var rent = D4.filter(function (e) { return e.RecurID === r1.id; }).sort(function (a, b) { return a.RecurMonth < b.RecurMonth ? -1 : 1; }), isp = D4.filter(function (e) { return e.RecurID === rB.id; })[0];
          EQ('B17-4a recurring: bad day / month refused; retry = same template; 3 months of rent + this month of internet due -> 4 Drafts (Amount blank, AmountOff, day 31 = month end), twice = none more',
            [x4.join(), r1b.id === r1.id, due4, run.length, rr.length, l4b.due, rent.map(function (e) { return e.RecurMonth; }).join(), rent.every(function (e) { return e.Status === 'Draft' && e.Amount === '' && e.AmountOff === 50000; }),
              oDay_(rent[0].ExpDate).slice(8) >= '28', [isp.AmountOff, isp.VAT, oDay_(isp.ExpDate).slice(8)].join('/'), l4b.recs.length >= 2].join('|'),
            'BADINPUT|day of month,BADINPUT|day of month,BADINPUT|first month,BADINPUT|first month|true|4|4|0|0|' + [oB17MonAdd_(mon, -2), oB17MonAdd_(mon, -1), mon].join() + '|true|true|2000/300/05|true');
          var od = ONE(rent[0].ExpID), CF = function (o, t) { rc(); return officeExpConfirm(t || tA, od.id, od.ev, Object.assign({ date: od.d, amt: 52000, vat: 0, method: 'Cheque', ref: 'CHQ-17' }, o)); };
          var x4b = [E(function () { CF({}, tV); }), E(function () { rc(); officeExpConfirm(tA, od.id, 1, { date: od.d, amt: 1, method: 'Cash' }); }), E(function () { CF({ ref: '' }); }), E(function () { rc(); officeExpConfirm(tA, e1.id, ONE(e1.id).ev, { date: DY(-1), amt: 1, method: 'Cash' }); })];
          CF({}); var R4 = EX(od.id), sk = ONE(rent[1].ExpID); rc(); officeExpCancel(tA, sk.id, sk.ev, 'paid with last month'); var R4b = EX(sk.id);
          rc(); var ed = LS().recs.filter(function (r) { return r.id === r1.id; })[0]; rc(); officeRecSave(tA, { id: r1.id, ev: ed.ev, payee: 'Landlord', cat: 'Office', amt: 50000, vat: 0, method: 'Bank transfer', job: '', day: 31, notes: 'Office rent', on: false });
          var off = LS(); rc(); var ed2 = off.recs.filter(function (r) { return r.id === r1.id; })[0];
          EQ('B17-4b confirm a draft: View refused, stale, cheque without no. refused, a confirmed one is not a draft; confirmed with a new amount (counts); AC 2 skips a draft month (Cancelled, nothing counted); template off: nothing due, edit kept',
            [x4b.join(), [R4.Status, R4.Amount, R4.AmountOff === '', R4.Method, R4.RefNo].join('/'), [R4b.Status, R4b.Amount === '', R4b.AmountOff].join('/'), off.due, ed2.on, ed2.from].join('|'),
            'NOACCESS,STALE,BADINPUT|reference no.,EXPSTATE|Confirmed|Confirmed/52000/true/Cheque/CHQ-17|Cancelled/true/50000|0|false|' + oB17MonAdd_(mon, -2));
          // B17-5 site claims
          if (!db.hasTab('ExpenseClaims')) upgradeIE(db);
          db.insert('Staff', [{ StaffID: 'STF-1701', Name: 'B17 Field', AppRole: 'Field' }, { StaffID: 'STF-1702', Name: 'B17 Yard', AppRole: 'Yard' }]);
          var cl = function (o) { db.insert('ExpenseClaims', Object.assign({ ClaimDate: oDayCell_(DY(-3)), Category: 'Fuel', Payee: 'Pump', Amount: 800, ReceiptPhoto: 'ExpenseClaims_Images/x.jpg', Status: 'Submitted', JobNo: J, StaffID: 'STF-1701' }, o)); };
          cl({ ClaimID: 'CL-1701' }); cl({ ClaimID: 'CL-1702' }); cl({ ClaimID: 'CL-1703', StaffID: 'STF-1702' }); cl({ ClaimID: 'CL-1704', ReceiptPhoto: '' });
          var AP = function (id, o) { rc(); return officeExpClaim(tA, id, Object.assign({ ok: true, method: 'Cash', ref: '' }, o)); }, l5 = LS();
          var x5 = [E(function () { AP('CL-1799'); }), E(function () { AP('CL-1703'); }), E(function () { AP('CL-1704'); }), E(function () { AP('CL-1702', { method: 'Pay order' }); }), E(function () { rc(); officeExpClaim(tA, 'CL-1702', { ok: false, note: '' }); })];
          var a5 = AP('CL-1701'), R5 = EX(a5.exp), C5 = find(db.rows('ExpenseClaims'), 'ClaimID', 'CL-1701'); rc(); officeExpClaim(tA, 'CL-1702', { ok: false, note: 'no receipt' });
          EQ('B17-5 claims listed (by name, photo); unknown / Yard staff / no photo / pay order without no. / reject without reason refused; approve in cash -> Confirmed expense on the job (claim Approved + ExpID); reject; twice refused',
            [l5.claims.filter(function (c) { return /^CL-17/.test(c.id); }).length, l5.claims.filter(function (c) { return c.id === 'CL-1701'; })[0].by, x5.join(), [R5.Status, R5.Amount, R5.Method, R5.JobNo === J].join('/'), [C5.Status, C5.ExpID === a5.exp].join('/'),
              find(db.rows('ExpenseClaims'), 'ClaimID', 'CL-1702').Status, E(function () { AP('CL-1701'); })].join('|'),
            '4|B17 Field|NOTFOUND,CLAIMROLE,CLAIMERR|CL-1704: no receipt photo,BADINPUT|reference no.,BADINPUT|reason|Confirmed/800/Cash/true|Approved/true|Rejected|CLAIMSTATE|Approved');
          // B17-6 job P/L + drafts / cancelled out
          var d6 = SV({ job: J, amt: 400, vat: 0, method: 'Cash', ref: '' }), o6 = ONE(d6.id); rc(); officeExpCancel(tH, d6.id, o6.ev, 'x');
          var ej = db.rows('Expenses').filter(function (e) { return String(e.JobNo) === J; }), sumA = RND(ej.reduce(function (s, e) { return s + num(e.Amount); }, 0)), P6 = (rc(), officeJobPl(tA, J));
          EQ('B17-6 job P/L counts confirmed expenses only (1,000 lorry + 800 claim; a cancelled one left out); a plain sum of Expenses.Amount (sheet reports) agrees',
            [P6.job.exp, P6.exps.length, sumA].join('|'), '1800|2|1800');
          // B17-7 PDF
          var kO = OB17_OPT_; OB17_OPT_ = { month: mon }; var sp = PDF_SPECS.Exp(db, ''); OB17_OPT_ = kO;
          var g = sp.blocks.filter(function (x) { return x.t === 'grid'; }), cg = g[0].rows, tot = cg[cg.length - 1], mine = db.rows('Expenses').filter(function (e) { return oB17St_(e) === 'Confirmed' && oDay_(e.ExpDate).slice(0, 7) === mon; });
          var want = RND(mine.reduce(function (s, e) { return s + num(e.Amount) + num(e.VAT); }, 0));
          EQ('B17-7 monthly PDF: title, by-category grid (total row = confirmed this month), by-day grid with day totals, record no. EXP-<month>, no sign block; officeExpPdf makes it, bad month refused',
            [/^EXPENSES — /.test(sp.blocks[0].text), tot[1], Number(String(tot[5]).replace(/,/g, '')) === want, g[1].rows.some(function (r) { return /^Day total/.test(r[4]); }), sp.docNo === 'EXP-' + mon, sp.folder, sp.blocks[sp.blocks.length - 1].text,
              !!(rc(), officeExpPdf(tV, mon)).url, E(function () { rc(); officeExpPdf(tV, '2026-1'); })].join('|'),
            'true|Total|true|true|true|Expenses|Computer-generated document — no signature required.|true|BADINPUT|month');
        } catch (e) { eq('B17 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } finally { OSG_DRV_ = kd; OEXPIC_ADD_ = ka; } })();
