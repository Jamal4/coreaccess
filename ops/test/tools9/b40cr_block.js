        // ---- B40 CodeRabbit / review round (17 Dec, harness only): one check per fix.
        // R-1 settlement of a timesheet job counts unbilled entries, R-2 a nonce retry only finishes entries the invoice accounts for, R-3 a half-done cancel (invoice Cancelled, entries still locked) finishes on the next try
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b40cr@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var TD = oDayOf_(e5.clock.now), dn0 = oQDn_(oDayCell_(TD)), D = function (k) { return oQDay_(dn0 - k); };
          var C = 'CUST-0402', S5 = 'SITE-0402'; db.insert('Customers', [{ CustID: C, Name: 'B40cr Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S5, CustID: C, Project: 'B40cr site', Address: 'x' }]);
          rc(); var q = officeQuoteSave(tH, { type: 'Manpower', cust: C, site: S5, date: '2026-12-17', valid: '2027-01-16', adv: 50, lines: [{ code: 'MP-SCF', desc: 'Scaffolder', qty: 20, unit: 'man-day', rate: 1500 }] }), jx = 'CAE/J/2026/952';
          db.insert('Jobs', [{ JobNo: jx, QuoteNo: q.no, CustID: C, SiteID: S5, JobType: 'Manpower', Status: 'Active' }]);
          var W = function (f) { rc(); return f(); }, ents = function () { return officeTsGet(tH, jx).entries; }, st = function () { return ents().map(function (e) { return e.st; }).join(); };
          var R = function (w, h, r) { return { date: D(1), worker: w, type: 'Normal', qty: h, rate: r, note: '' }; };
          var bill = function (nonce, ids) { return W(function () { return officeTsBill(tH, { nonce: nonce, job: jx, ids: ids, group: 'worker', date: TD }); }); };
          var settle = function () { return JSON.stringify(oB14Set_(db, find(db.rows('Jobs'), 'JobNo', jx), '2026-12-20', true)); };
          W(function () { return officeTsSave(tH, jx, [R('Ali', 10, 150), R('Babul', 8, 100), R('Cyrus', 5, 100)]); });
          var id = ents().map(function (e) { return e.id; });
          EQ('B40cr-1 settlement of a job with 3 unbilled entries says so (not "quote not invoiced")', [/3 timesheet entries not billed/.test(settle()), /quote .* not invoiced yet/.test(settle())].join(), 'true,false');
          var a = bill('b40crnonce000001', [id[0], id[1]]);
          EQ('B40cr-1b one entry left: "1 timesheet entry not billed"; all billed: nothing open', (function () { var x = /1 timesheet entry not billed/.test(settle()); var b = bill('b40crnonce000002', [id[2]]); return [x, /timesheet entr/.test(settle()), /no timesheet entries/.test(settle()), b.no !== a.no].join(); })(), 'true,false,false,true');
          // R-2: a retry with the same nonce but another entry never attaches that entry to the old invoice
          var c = W(function () { return officeTsSave(tH, jx, [R('Dilip', 4, 100)].concat([])); }), id4 = ents().filter(function (e) { return e.w === 'Dilip'; })[0].id;
          var again = bill('b40crnonce000001', [id4]);
          EQ('B40cr-2 same nonce + another open entry: the old invoice is returned, the entry stays Open (not attached to an invoice that does not include it)', [again.no === a.no, again.again === true, ents().filter(function (e) { return e.id === id4; })[0].st].join(), 'true,true,Open');
          // R-2b: the real retry (an entry the first try left Open, the invoice does include it) is finished
          var t2 = find(db.rows('Timesheet'), 'EntryID', id[1]); db.update('Timesheet', t2, { Status: 'Open', InvNo: '', Nonce: '' });
          var fin = bill('b40crnonce000001', [id[0], id[1]]);
          EQ('B40cr-2b an interrupted bill tried again (entry 2 left Open, the invoice already has its line): entry 2 is finished, still one invoice', [fin.no === a.no, ents().filter(function (e) { return e.id === id[1]; })[0].st, ents().filter(function (e) { return e.id === id[1]; })[0].inv === a.no].join(), 'true,Billed,true');
          // R-3: a cancel that stopped after the invoice was set Cancelled: the entries open on the next try
          var ev0 = officeInvGet(tH, a.no).inv.ev; db.update('Invoices', find(db.rows('Invoices'), 'InvNo', a.no), { Status: 'Cancelled', CancelReason: 'half' });
          var x = W(function () { return officeInvCancel(tH, a.no, ev0, 'B40cr half cancel'); });
          EQ('B40cr-3 a half-done cancel (invoice Cancelled, entries still locked) is finished by the next cancel: entries Open, no invoice number', [x.again === true, [id[0], id[1]].map(function (i) { var e = ents().filter(function (y) { return y.id === i; })[0]; return e.st + ':' + (e.inv || '-'); }).join()].join('|'), 'true|Open:-,Open:-');
        } catch (e) { eq('B40cr block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
