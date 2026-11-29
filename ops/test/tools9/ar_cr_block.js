        // ---- CR AC2 (29 Nov, harness only): one test per CodeRabbit fix F2-F6, F8-F11, F13 (F1 = pg_ar exit code, F7 / F12 = page tests in pg_ar)
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['crd@t.com', 'cr2@t.com', 'cr1@t.com', 'crh@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tD = add(em[0], oDir_()), tA = add(em[1], { AC: 2 }), tV = add(em[2], { AC: 1 }), tH = add(em[3], { AC: 3 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } }, N = 0, nn = function () { return 'crnonce' + (100000000000 + (++N)); };
          var inv = function (n) { return find(db.rows('Invoices'), 'InvNo', n); }, pay = function (id) { return find(db.rows('Payments'), 'PayID', id); }, I = function (n) { return officeArList(tA).invs.filter(function (i) { return i.no === n; })[0]; };
          var T = function (f) { var n = LAST; try { f(); } catch (e) { eq('CR crash after ' + (n || 'start').slice(0, 8), String(e && e.message || e).slice(0, 160), 'no crash'); } };
          var once = function (o, k, when) { var keep = o[k], hit = false; o[k] = function () { if (!hit && when.apply(null, arguments)) { hit = true; throw new Error('Sheets is down'); } return keep.apply(this, arguments); }; return function () { o[k] = keep; }; };
          var G = (function () { return this; })(), onceG = function (k) { var keep = G[k], hit = false; G[k] = function () { if (!hit) { hit = true; throw new Error('Sheets is down'); } return keep.apply(this, arguments); }; return function () { G[k] = keep; }; };
          var C = 'CUST-0961', QH = 'CAE/Q/2026/961', QS = 'CAE/Q/2026/962', QM = 'CAE/Q/2026/963', QV = 'CAE/Q/2026/964', D = '2026-11-18';
          db.insert('Customers', { CustID: C, Name: 'CR Client', PaymentDays: 10, Status: 'Active' }); db.insert('Sites', { SiteID: 'SITE-0961', CustID: C, Project: 'CR site', Address: 'x' }); ensureSiteLoc(db, must(db, 'Sites', 'SiteID', 'SITE-0961'));
          var X = { CustID: C, SiteID: 'SITE-0961' };
          testQuote_(db, QH, 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 5, 1, 90]], X);
          testQuote_(db, QS, 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 2, '', 1250]], X);
          testQuote_(db, QM, 'Project', [['SV-ERECT', 'Scaffold erection + dismantle', 'm²', 10, '', 200, 'Milestone']], X);
          testQuote_(db, QV, 'Rental', [['BD-ST-207', 'Steel board 2.07 m', 'pc', 6, 1, 40]], X);
          var JH = quoteToJob(db, QH), JS = quoteToJob(db, QS), JM = quoteToJob(db, QM), JV = quoteToJob(db, QV);
          postOpeningStock(db, [{ ItemCode: 'RL-STD-20', Qty: Math.max(0, -stockAt(db, 'RL-STD-20', LOC.YARD)) + 20 }], new Date(2026, 8, 1));
          postChallan(db, createChallan(db, { jobNo: JH, date: '01-Oct-2026', lines: [{ itemCode: 'RL-STD-20', qty: 5 }] }));
          var S1, kS = nn();
          // F3 invoice: the cache lost -> the retry finds the invoice by its row's nonce (r37c: NOTHING)
          T(function () {
            rc(); S1 = officeInvMake(tA, { nonce: kS, job: JS, kind: 'quote', date: D }).nos[0]; e5.cdel('OARI:' + kS);
            var r = (rc(), officeInvMake(tA, { nonce: kS, job: JS, kind: 'quote', date: D }));
            EQ('CR-F3a invoice retry with the cache lost = the same invoice', [r.again, r.nos.join()].join(), 'true,' + S1);
          });
          // F3 receipt: the cache lost -> no second MR
          var R1;
          T(function () {
            var k = nn(), x = { nonce: k, cust: C, date: D, method: 'Bank transfer', amt: 100, alloc: [{ type: 'INV', no: S1, amt: 100 }] }, n0 = db.rows('Payments').length;
            rc(); R1 = officeRcSave(tA, x).id; e5.cdel('OARR:' + k); rc(); var r2 = officeRcSave(tA, x);
            EQ('CR-F3b receipt retry with the cache lost = the same MR', [r2.id === R1, db.rows('Payments').length - n0].join(), 'true,1');
          });
          // F8: the allocation rows went in, a later step failed -> applied, no ALLOC warning (r37c: ALLOC)
          T(function () {
            var un = onceG('refreshDoc'), r; try { rc(); r = officeRcSave(tA, { nonce: nn(), cust: C, date: D, method: 'Bank transfer', amt: 50, alloc: [{ type: 'INV', no: S1, amt: 50 }] }); } finally { un(); }
            EQ('CR-F8 alloc rows in, refresh failed -> no warning, doc refreshed', [r.warn || '', db.rows('Allocations').filter(function (a) { return a.PayID === r.id; }).length, inv(S1).Status].join(), ',1,Part paid');
          });
          // F4: a cancel that failed after its reversals: the retry still refreshes every document it paid (r37c: Part paid)
          T(function () {
            var all = db.rows('Payments').filter(function (p) { return p.PartyID === C && p.Direction === 'In'; }), un, e1;
            rc(); officeRcCancel(tH, all[1].PayID, 'twice'); un = onceG('refreshDoc');
            try { e1 = E(function () { rc(); officeRcCancel(tH, all[0].PayID, 'twice'); }); } finally { un(); }
            rc(); officeRcCancel(tH, all[0].PayID, 'twice');
            EQ('CR-F4 cancel retry refreshes the documents it paid', [e1, pay(all[0].PayID).ChequeStatus, I(S1).paid, inv(S1).Status].join(), 'Sheets is down,Cancelled,0,Sent');
          });
          // F2: a cancelled receipt prints no active allocations, never "on account"
          T(function () {
            var g = PDF_SPECS.Receipt(db, R1).blocks.filter(function (b) { return b.t === 'grid'; })[0].rows;
            EQ('CR-F2 cancelled receipt: no active allocations', JSON.stringify(g), '[["1","No active allocations","—"]]');
          });
          // F5: a linked PDF known to print old data: a view login gets NOPDF (r37c: the stale link)
          T(function () {
            rc(); var k = officeRcSave(tA, { nonce: nn(), cust: C, date: D, method: 'Bank transfer', amt: 10 }).id, u = officeRcPdf(tA, k).url;
            rc(); officeRcCancel(tH, k, 'test');
            EQ('CR-F5 view login, PDF out of date -> NOPDF', [pay(k).PDF === u, E(function () { officeRcPdf(tV, k); })].join(), 'true,NOPDF');
          });
          // F10 / F11: Drive with file ids; the link write fails after it started -> the new files are kept; a binned new file is never linked
          T(function () {
            var kD = G.DriveApp, kM = QF5_STUB_.make, bin = [], dead = {}, n = 0, fid = function () { return 'CRPDF' + (++n) + 'abcdefghijklmnopqrstuvwx'; };
            G.DriveApp = { getFileById: function (id) { return { getId: function () { return id; }, setTrashed: function () { bin.push(id); }, isTrashed: function () { return !!dead[id]; }, getDateCreated: function () { return new Date(1000 + n); } }; } };
            QF5_STUB_.make = function () { var a = fid(), b = fid(); return { url: 'https://drive.google.com/file/d/' + a + '/view', doc: 'https://docs.google.com/document/d/' + b + '/edit', file: 'x.pdf', placeholders: 0 }; };
            try {
              rc(); var k = officeRcSave(tA, { nonce: nn(), cust: C, date: D, method: 'Bank transfer', amt: 12 }).id, un = once(db, 'update', function (t, r, c) { return t === 'Payments' && c && 'PDF' in c; }), e1;
              try { e1 = E(function () { officeRcPdf(tA, k); }); } finally { un(); }
              EQ('CR-F10 link write started then failed -> new files not binned', [e1, bin.length].join(), 'Sheets is down,0');
              var u1 = officeRcPdf(tA, k).url; e5.del('OARP:' + k); bin.length = 0;
              QF5_STUB_.make = function () { var a = fid(); dead[a] = 1; return { url: 'https://drive.google.com/file/d/' + a + '/view', doc: '', file: 'x.pdf', placeholders: 0 }; };
              var e2 = E(function () { officeRcPdf(tA, k); });
              EQ('CR-F11 new file already binned -> not linked, old link kept', [e2, pay(k).PDF === u1, bin.length].join(), 'STALE,true,1');
            } finally { G.DriveApp = kD; QF5_STUB_.make = kM; }
          });
          // F6: hire, the 2nd period failed -> the retry returns both invoices this nonce made (r37c: only the new one)
          T(function () {
            var k = nn(), c = 0, un = once(db, 'insert', function (t) { return t === 'Invoices' && ++c === 2; }), e1;
            try { e1 = E(function () { rc(); officeInvMake(tA, { nonce: k, job: JH, kind: 'hire', date: D }); }); } finally { un(); }
            rc(); var r = officeInvMake(tA, { nonce: k, job: JH, kind: 'hire', date: D });
            EQ('CR-F6 hire retry after a 2nd-period failure = both invoices', [e1.slice(0, 7), r.nos.length, r.again, r.nos.every(function (x) { return inv(x)[OAR_NONCE_] === k; }), !!e5.get('OARI:' + k)].join(), 'BILLERR,2,true,true,false');
          });
          // F9: stage invoice cancel: stages reset before the invoice is marked; a cancelled one with stages left is finished on retry
          T(function () {
            rc(); var M = officeInvMake(tA, { nonce: nn(), job: JM, kind: 'stage', date: D, stages: [1] }).nos[0], ev = I(M).ev, un = once(db, 'update', function (t) { return t === 'Milestones'; }), e1;
            try { e1 = E(function () { rc(); officeInvCancel(tH, M, ev, 'x'); }); } finally { un(); }
            var s1 = inv(M).Status, e2 = E(function () { rc(); officeInvCancel(tH, M, I(M).ev, 'x'); });
            EQ('CR-F9a stages first; retry finishes', [e1, s1, e2, inv(M).Status, milestoneRows(db, QM)[0].Status].join(), 'Sheets is down,Draft,ok,Cancelled,Reached');
            db.update('Milestones', milestoneRows(db, QM)[0], { Status: 'Invoiced', InvNo: M }); // a cancel from r37 that stopped after the invoice
            var e3 = E(function () { rc(); officeInvCancel(tH, M, 0, 'x'); });
            EQ('CR-F9b cancelled invoice with stages left -> finished', [e3, milestoneRows(db, QM)[0].Status, milestoneRows(db, QM)[0].InvNo].join(), 'ok,Reached,');
          });
          // F13 (check, refuted): vendor-only rental job, full vendor return + full off-hire notice -> the hire end is reached as for own stock
          T(function () {
            ['MatSource', 'SupID', 'SupplierRef'].forEach(function (c) { db.ensureColumn('Challans', c); });
            var v = function (no) { db.update('Challans', must(db, 'Challans', 'ChallanNo', no), { MatSource: 'Vendor', SupID: 'SUP-0001' }); postChallan(db, no); };
            v(createChallan(db, { jobNo: JV, date: '01-Nov-2026', fromLoc: LOC.SUPPLIER, lines: [{ itemCode: 'BD-ST-207', qty: 6 }] }));
            v(createChallan(db, { jobNo: JV, kind: 'Return', date: '10-Nov-2026', lines: [{ itemCode: 'BD-ST-207', qty: 6 }] }));
            db.insert('OffHire', { OHNNo: nextId(db, 'OHN', '03-Nov-2026'), JobNo: JV, NoticeDate: toDate('03-Nov-2026'), OffHireDate: toDate('10-Nov-2026'), Scope: 'Full' });
            rc(); var r = officeInvMake(tA, { nonce: nn(), job: JV, kind: 'hire', date: D });
            EQ('CR-F13 vendor-only job reaches its hire end (Off-hire, nothing more billed; no Final when nothing is left to adjust)', [r.nos.map(function (n) { return inv(n).Kind; }).join(), find(db.rows('Jobs'), 'JobNo', JV).Status, E(function () { rc(); officeInvMake(tA, { nonce: nn(), job: JV, kind: 'hire', date: D }); })].join(), 'Hire,Off-hire,NOTHING');
          });
        } catch (e) { eq('CR block crash after ' + (LAST || 'start').slice(0, 8), String(e && e.message || e).slice(0, 200), 'no crash'); } })();
