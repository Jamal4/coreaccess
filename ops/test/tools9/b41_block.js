        // ---- B41 (17 Dec, harness only): billed timesheet entries stay editable until their invoice has money on it; the invoice follows; the PDF ends with the usual subtotal / VAT / total block.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b41@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var TD = oDayOf_(e5.clock.now), dn0 = oQDn_(oDayCell_(TD)), D = function (k) { return oQDay_(dn0 - k); };
          var C = 'CUST-0412', S5 = 'SITE-0412'; db.insert('Customers', [{ CustID: C, Name: 'B41 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S5, CustID: C, Project: 'B41 site', Address: 'x' }]);
          rc(); var q = officeQuoteSave(tH, { type: 'Manpower', cust: C, site: S5, date: '2026-12-17', valid: '2027-01-16', adv: 0, lines: [{ code: 'MP-SCF', desc: 'Scaffolder', qty: 20, unit: 'man-day', rate: 1500 }] }), jx = 'CAE/J/2026/953';
          db.insert('Jobs', [{ JobNo: jx, QuoteNo: q.no, CustID: C, SiteID: S5, JobType: 'Manpower', Status: 'Active' }]);
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 3).join('|'); } };
          var W = function (f) { rc(); return f(); }, ents = function () { return officeTsGet(tH, jx).entries; }, byId = function (i) { return ents().filter(function (e) { return e.id === i; })[0]; };
          var R = function (w, h, r) { return { date: D(1), worker: w, type: 'Normal', qty: h, rate: r, note: '' }; };
          var J = function () { return find(db.rows('Jobs'), 'JobNo', jx); }, gross = function (sub) { return grossOf_(sub, jobVAT_(db, J()), jobVATIncl_(db, J())); };
          var lines = function (no) { return db.rows('InvoiceLines').filter(function (l) { return l.InvNo === no; }); }, inv = function (no) { return find(db.rows('Invoices'), 'InvNo', no); };
          W(function () { return officeTsSave(tH, jx, [R('Ali', 10, 150), R('Babul', 8, 100), R('Cyrus', 5, 100)]); });
          var id = ents().map(function (e) { return e.id; });
          var a = W(function () { return officeTsBill(tH, { nonce: 'b41nonce00000001', job: jx, ids: [id[0], id[1]], group: 'date', date: TD }); });
          EQ('B41-1 a billed entry on a Draft invoice is editable (lk empty); the bill remembers its grouping (date)', [byId(id[0]).st, byId(id[0]).lk === '', find(db.rows('Timesheet'), 'EntryID', id[0]).Op].join('|'), 'Billed|true|date');
          // edit: Ali 10 h -> 12 h; the invoice lines and total follow, same grouping, Rev + 1, entry still Billed on the same invoice
          var e0 = byId(id[0]), r1 = W(function () { return officeTsSave(tH, jx, [{ id: id[0], ver: e0.v, date: D(1), worker: 'Ali', type: 'Normal', qty: 12, rate: 150, note: '' }]); });
          EQ('B41-2 edit 10 h -> 12 h: entry Billed on the same invoice, invoice total = entered total (2 600 + VAT), Rev 1, no second invoice, view says which invoice was updated, a Draft has no PDF to remake',
            [byId(id[0]).st, byId(id[0]).inv === a.no, invTotal(db, a.no) + '=' + gross(2600), num(inv(a.no).Rev), db.rows('Invoices').filter(function (i) { return i.JobNo === jx; }).length, r1.upd.join(), !r1.pdfErr, String(inv(a.no).AfterSent || '')].join('|'),
            ['Billed', 'true', gross(2600) + '=' + gross(2600), 1, 1, a.no, 'true', ''].join('|'));
          EQ('B41-2b the invoice lines are what the entries make by date (one line per date, kind and rate)', lines(a.no).map(function (l) { return l.Qty + '@' + l.Rate; }).sort().join(), '12@150,8@100'.split(',').sort().join());
          // an edit that changes nothing in the invoice (note only) leaves it alone
          var e0b = byId(id[0]), r1b = W(function () { return officeTsSave(tH, jx, [{ id: id[0], ver: e0b.v, date: D(1), worker: 'Ali', type: 'Normal', qty: 12, rate: 150, note: 'rain delay' }]); });
          EQ('B41-2c a note-only edit does not touch the invoice (Rev stays 1, nothing updated)', [num(inv(a.no).Rev), r1b.upd.length].join('|'), '1|0');
          // a stale copy is still refused
          EQ('B41-3 an older copy of a billed entry is refused STALE', W(function () { return E(function () { officeTsSave(tH, jx, [{ id: id[0], ver: e0.v, date: D(1), worker: 'Ali', type: 'Normal', qty: 1, rate: 1, note: '' }]); }); }), 'STALE');
          // sent invoice: still editable, flagged AfterSent
          db.update('Invoices', inv(a.no), { Status: 'Sent' });
          var e1 = byId(id[1]), r2_ = W(function () { return officeTsSave(tH, jx, [{ id: id[1], ver: e1.v, date: D(1), worker: 'Babul', type: 'Normal', qty: 9, rate: 100, note: '' }]); });
          EQ('B41-4 a Sent invoice follows too (total, Rev 2, AfterSent Yes); its changed number is returned for the PDF', [invTotal(db, a.no) + '=' + gross(2700), num(inv(a.no).Rev), String(inv(a.no).AfterSent), r2_.upd.join(), String(inv(a.no).Status)].join('|'),
            [gross(2700) + '=' + gross(2700), 2, 'Yes', a.no, 'Sent'].join('|'));
          // delete one of two billed entries: invoice follows; the last one cannot be deleted
          var r3 = W(function () { return officeTsDel(tH, jx, id[1], byId(id[1]).v); });
          EQ('B41-5 delete a billed entry: the invoice drops its line (total of the 12 h only), Rev 3; deleting the last entry of the invoice is refused (cancel the invoice instead)',
            [invTotal(db, a.no) + '=' + gross(1800), num(inv(a.no).Rev), r3.upd.join(), W(function () { return E(function () { officeTsDel(tH, jx, id[0], byId(id[0]).v); }); }), byId(id[0]).st].join('|'), [gross(1800) + '=' + gross(1800), 3, a.no, 'TSLAST|' + a.no, 'Billed'].join('|'));
          // money received: locked
          db.update('Invoices', inv(a.no), { Status: 'Part paid' });
          var e0c = ents().filter(function (e) { return e.id === id[0]; })[0];
          EQ('B41-6 money on the invoice: the entry shows lk PAID; edit and delete are refused TSBILLED|invoice|PAID', [e0c.lk, W(function () { return E(function () { officeTsSave(tH, jx, [{ id: id[0], ver: e0c.v, date: D(1), worker: 'Ali', type: 'Normal', qty: 1, rate: 1, note: '' }]); }); }), W(function () { return E(function () { officeTsDel(tH, jx, id[0], e0c.v); }); })].join('|'),
            ['PAID', 'TSBILLED|' + a.no + '|PAID', 'TSBILLED|' + a.no + '|PAID'].join('|'));
          db.update('Invoices', inv(a.no), { Status: 'Draft' });
          // an invoice corrected by hand is not rewritten by the entries
          var l0 = lines(a.no)[0]; db.update('InvoiceLines', l0, { Rate: num(l0.Rate) + 1 });
          var e0d = byId(id[0]);
          EQ('B41-7 an invoice whose lines were changed by hand (Correct invoice) is refused TSINVMOD; nothing changes', [W(function () { return E(function () { officeTsSave(tH, jx, [{ id: id[0], ver: e0d.v, date: D(1), worker: 'Ali', type: 'Normal', qty: 3, rate: 150, note: '' }]); }); }), byId(id[0]).q].join('|'), 'TSINVMOD|' + a.no + '|12');
          db.update('InvoiceLines', lines(a.no)[0], { Rate: num(l0.Rate) });
          // the PDF ends with the usual totals block
          var spec = PDF_SPECS.Timesheet(db, jx), bl = spec.blocks, tx = JSON.stringify(bl), sm = bl.filter(function (b) { return b.t === 'sums'; })[0], grid = bl.filter(function (b) { return b.t === 'grid'; })[0];
          EQ('B41-8 timesheet PDF: no total row inside the entries table; a Subtotal / VAT / Total block follows (as on invoices)', [!!sm, sm && /Subtotal/.test(JSON.stringify(sm.rows)), sm && /VAT/.test(JSON.stringify(sm.rows)), sm && /Total \(BDT\)/.test(JSON.stringify(sm.rows)), /Total \(BDT, before VAT\)/.test(tx), grid.rows.some(function (r) { return /^Total/.test(String(r[2])); })].join('|'), 'true|true|true|true|false|false');
          // ---- CodeRabbit round 2 on 1192b42 (cr_b40_round2.json): F3 field order, F2 recovery by the bill's id, F1 an incomplete invoice is not left live
          var cy = id[2], liveInv = function () { return db.rows('Invoices').filter(function (i) { return i.JobNo === jx && i.Status !== 'Cancelled'; }).length; };
          var u0 = db.update, row = find(db.rows('Timesheet'), 'EntryID', cy), thrown = '';
          db.update = function (t, o, p) { if (t === 'Timesheet') { var k0 = Object.keys(p)[0]; var one = {}; one[k0] = p[k0]; u0.call(db, t, o, one); throw new Error('cut after ' + k0); } return u0.apply(db, arguments); };
          try { oTsLink_(db, [row], 'CAE/INV/2026/999', 'b41nonce00000009', 'worker'); } catch (e) { thrown = String(e.message); } finally { db.update = u0; }
          EQ('B41-9 F3 a link cut after its first cell leaves the entry Billing, never Billed without its invoice number', [thrown, String(find(db.rows('Timesheet'), 'EntryID', cy).Status), String(find(db.rows('Timesheet'), 'EntryID', cy).InvNo)].join('|'), 'cut after InvNo|Open|CAE/INV/2026/999');
          oTsFree_(db, [find(db.rows('Timesheet'), 'EntryID', cy)]);
          // F2: the bill made its invoice, the link stopped (entry still Billing), an Accounts head corrected the invoice: recovery keeps that invoice (no second one)
          var b2 = W(function () { return officeTsBill(tH, { nonce: 'b41nonce00000002', job: jx, ids: [cy], group: 'worker', date: TD }); }), n0 = liveInv(), i2 = b2.no;
          EQ('B41-10a the invoice carries the bill id from the moment its header is written', String(inv(i2).TsOp), 'b41nonce00000002');
          u0.call(db, 'Timesheet', find(db.rows('Timesheet'), 'EntryID', cy), { Status: 'Billing', InvNo: '', Op: 'worker|' + TD });
          db.update('InvoiceLines', lines(i2)[0], { Rate: 160 }); db.update('Invoices', inv(i2), { Rev: 1 });
          var rv = W(function () { return officeTsGet(tH, jx); });
          EQ('B41-10 F2 recovery after a correction: the entry is Billed on the corrected invoice, no second invoice, nothing cancelled', [byId(cy).st, byId(cy).inv === i2, liveInv() === n0, String(inv(i2).Status)].join('|'), 'Billed|true|true|Draft');
          // F1: header written, the lines never were, the run stopped: that invoice is cancelled, the entry is Open; the next bill makes the one live invoice
          W(function () { return officeTsSave(tH, jx, [R('Dev', 2, 100)]); }); var dv = ents().filter(function (e) { return e.w === 'Dev'; })[0].id;
          var b3 = W(function () { return officeTsBill(tH, { nonce: 'b41nonce00000003', job: jx, ids: [dv], group: 'worker', date: TD }); }), i3 = b3.no, n1 = liveInv();
          uiDelRows_(db, 'InvoiceLines', lines(i3).slice()); u0.call(db, 'Timesheet', find(db.rows('Timesheet'), 'EntryID', dv), { Status: 'Billing', InvNo: '', Op: 'worker|' + TD });
          W(function () { return officeTsGet(tH, jx); });
          EQ('B41-11 F1 an incomplete invoice (no lines) is cancelled on recovery; its entry is Open again', [String(inv(i3).Status), byId(dv).st, liveInv() === n1 - 1].join('|'), 'Cancelled|Open|true');
          var b4 = W(function () { return officeTsBill(tH, { nonce: 'b41nonce00000004', job: jx, ids: [dv], group: 'worker', date: TD }); });
          EQ('B41-12 the next bill makes the one live invoice for it', [b4.no !== i3, byId(dv).inv === b4.no, liveInv() === n1].join('|'), 'true|true|true');
        } catch (e) { eq('B41 block ran: ' + LAST, String(e && e.stack || e).slice(0, 300), 'ok'); } })();
