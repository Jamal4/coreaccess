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
          // R-2 (CodeRabbit #4962145545): a retry of a bill is judged by identity (the entries that bill holds), never by an equal sum
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var c = W(function () { return officeTsSave(tH, jx, [R('Dilip', 4, 100)]); }), id4 = ents().filter(function (e) { return e.w === 'Dilip'; })[0].id, inv00 = db.rows('Invoices').length;
          var tB = find(db.rows('Timesheet'), 'EntryID', id[1]); db.update('Timesheet', tB, { Status: 'Billing', InvNo: '', Op: 'worker|' + TD }); // the bill stopped after entry 1 was linked: entry 2 is still in the operation record
          var again = W(function () { return E(function () { officeTsBill(tH, { nonce: 'b40crnonce000001', job: jx, ids: [id[0], id4], group: 'worker', date: TD }); }); });
          EQ('B40cr-2 a retry with the same bill id but another entry (same value) in place of the missing one is refused (STALE): that entry stays Open, the missing one is finished on the old invoice', [again, ents().filter(function (e) { return e.id === id4; })[0].st, ents().filter(function (e) { return e.id === id[1]; })[0].inv === a.no, db.rows('Invoices').length - inv00].join(), 'STALE,Open,true,0');
          var fin = bill('b40crnonce000001', [id[0], id[1]]);
          EQ('B40cr-2b the real retry (the entries the bill holds) returns the same invoice, no second one; all of its entries are Billed on it', [fin.no === a.no, fin.again === true, ents().filter(function (e) { return e.id === id[0] || e.id === id[1]; }).map(function (e) { return e.st + ':' + (e.inv === a.no); }).join(), db.rows('Invoices').length - inv00].join('|'), 'true|true|Billed:true,Billed:true|0');
          // R-3: a cancel that stopped after the invoice was set Cancelled: the entries open on the next try
          var ev0 = officeInvGet(tH, a.no).inv.ev; db.update('Invoices', find(db.rows('Invoices'), 'InvNo', a.no), { Status: 'Cancelled', CancelReason: 'half' });
          var x = W(function () { return officeInvCancel(tH, a.no, ev0, 'B40cr half cancel'); });
          EQ('B40cr-3 a half-done cancel (invoice Cancelled, entries still locked) is finished by the next cancel: entries Open, no invoice number', [x.again === true, [id[0], id[1]].map(function (i) { var e = ents().filter(function (y) { return y.id === i; })[0]; return e.st + ':' + (e.inv || '-'); }).join()].join('|'), 'true|Open:-,Open:-');
          // R-4 .. R-7 (CodeRabbit on PR #78): stale edit / delete, stale plan, VAT wording on the PDF
          W(function () { return officeTsSave(tH, jx, [R('Eli', 6, 100)]); });
          var ee = officeTsGet(tH, jx).entries.filter(function (e) { return e.w === 'Eli'; })[0], eo = { id: ee.id, date: D(1), worker: 'Eli', type: 'Normal', qty: 6, rate: 120, note: '' };
          W(function () { return officeTsSave(tH, jx, [Object.assign({ ver: ee.v }, eo)]); });
          var late = W(function () { return E(function () { officeTsSave(tH, jx, [Object.assign({ ver: ee.v }, eo, { note: 'late' })]); }); }), now1 = officeTsGet(tH, jx).entries.filter(function (e) { return e.id === ee.id; })[0];
          EQ('B40cr-4 an edit made from an older copy (rate changed meanwhile) is refused (STALE), the stored rate stays 120; the current copy saves', [/STALE/.test(String(late)), now1.r, now1.n === ''].join(), 'true,120,true');
          var dl = W(function () { return E(function () { officeTsDel(tH, jx, ee.id, ee.v); }); });
          EQ('B40cr-5 a delete from an older copy is refused (STALE), the entry stays Open', [/STALE/.test(String(dl)), officeTsGet(tH, jx).entries.filter(function (e) { return e.id === ee.id; })[0].st].join(), 'true,Open');
          var exp = { sub: 720, total: 720, adv: 0 }, pl = officeTsPlan(tH, { job: jx, ids: [ee.id], group: 'worker' }); exp = { sub: pl.sub, total: pl.total, adv: pl.adv };
          W(function () { return officeTsSave(tH, jx, [{ id: ee.id, ver: officeTsGet(tH, jx).entries.filter(function (e) { return e.id === ee.id; })[0].v, date: D(1), worker: 'Eli', type: 'Normal', qty: 6, rate: 200, note: '' }]); });
          var sb = W(function () { return E(function () { officeTsBill(tH, { nonce: 'b40crnonce000009', job: jx, ids: [ee.id], group: 'worker', date: TD, expect: exp }); }); });
          EQ('B40cr-6 billing with the totals previewed before the rate changed is refused (STALE), the entry stays Open, no invoice', [/STALE/.test(String(sb)), officeTsGet(tH, jx).entries.filter(function (e) { return e.id === ee.id; })[0].st].join(), 'true,Open');
          var vi = jobVATIncl_; jobVATIncl_ = function () { return true; }; var pt; try { pt = JSON.stringify(PDF_SPECS.Timesheet(db, jx).blocks); } finally { jobVATIncl_ = vi; }
          EQ('B40cr-7 the timesheet PDF of an included-VAT job says "Price incl. VAT" (totals block) and never "VAT is added"', [/Price incl\. VAT/.test(pt), /Amounts include VAT/.test(pt), /VAT is added/.test(pt)].join(), 'true,true,false');
          // finding 1 (#4962145529): a new row has an id of its own, a Save sent again never adds it twice
          var nw = { cid: 'b40crcid0000001a', date: D(1), worker: 'Gus', type: 'Normal', qty: 2, rate: 100, note: '' }, nw2 = { cid: 'b40crcid0000002b', date: D(1), worker: 'Hal', type: 'Normal', qty: 3, rate: 100, note: '' }, cnt = function (w) { return ents().filter(function (e) { return e.w === w; }).length; };
          W(function () { return officeTsSave(tH, jx, [nw]); }); W(function () { return officeTsSave(tH, jx, [nw, nw2]); }); W(function () { return officeTsSave(tH, jx, [nw, nw2]); });
          EQ('B40cr-8 a Save sent again (lost reply / half-done insert) with the same row ids adds each new row once; a row id used twice in one Save, or not a valid id, is refused',
            [cnt('Gus'), cnt('Hal'), W(function () { return E(function () { officeTsSave(tH, jx, [nw, nw]); }); }), W(function () { return E(function () { officeTsSave(tH, jx, [Object.assign({}, nw, { cid: 'X!' })]); }); })].join('|'), '1|1|BADINPUT|row 2 entry|BADINPUT|row 1 entry');
          // finding 3 (#4962145570): the bill is recorded before makeInvoice_ writes; the log line of the invoice failing after the insert never leads to a second invoice
          W(function () { return officeTsSave(tH, jx, [R('Fay', 5, 100)]); }); var idF = ents().filter(function (e) { return e.w === 'Fay'; })[0].id, inv1 = db.rows('Invoices').length, lg = log_, rF;
          log_ = function (d, act) { if (act === 'Invoice created') throw new Error('log down'); return lg.apply(this, arguments); };
          try { rF = W(function () { return officeTsBill(tH, { nonce: 'b40crnonce000010', job: jx, ids: [idF], group: 'worker', date: TD }); }); } finally { log_ = lg; }
          var rF2 = W(function () { return officeTsBill(tH, { nonce: 'b40crnonce000010', job: jx, ids: [idF], group: 'worker', date: TD }); }), eF = ents().filter(function (e) { return e.id === idF; })[0];
          EQ('B40cr-9 the invoice was written but its log line failed: that invoice is used (entry Billed on it, warning LOG), and the retry returns it — one invoice in all', [eF.st, eF.inv === rF.no, rF.warn, rF2.no === rF.no, rF2.again === true, db.rows('Invoices').length - inv1, db.rows('InvoiceLines').filter(function (l) { return l.InvNo === rF.no; }).length].join('|'), 'Billed|true|LOG|true|true|1|1');
          // a bill that died after the invoice was written (entries still in Billing) is finished by the retry; one that died before is released by the next write
          W(function () { return officeTsSave(tH, jx, [R('Gus2', 7, 100), R('Hal2', 2, 100)]); }); var idG = ents().filter(function (e) { return e.w === 'Gus2'; })[0].id, idH = ents().filter(function (e) { return e.w === 'Hal2'; })[0].id, inv2 = db.rows('Invoices').length, lk = oTsLink_;
          oTsLink_ = function () { throw new Error('process died'); }; var died; try { died = W(function () { return E(function () { officeTsBill(tH, { nonce: 'b40crnonce000011', job: jx, ids: [idG], group: 'worker', date: TD }); }); }); } finally { oTsLink_ = lk; }
          var raw = function (i) { return find(db.rows('Timesheet'), 'EntryID', i).Status; }, stuck = raw(idG), rG = W(function () { return officeTsBill(tH, { nonce: 'b40crnonce000011', job: jx, ids: [idG], group: 'worker', date: TD }); }), eG = ents().filter(function (e) { return e.id === idG; })[0];
          var tH2 = find(db.rows('Timesheet'), 'EntryID', idH); db.update('Timesheet', tH2, { Status: 'Billing', Nonce: 'b40crnonce000012', Op: 'worker|' + TD }); var rel0 = raw(idH);
          W(function () { return officeTsSave(tH, jx, [R('Ida', 1, 100)]); }); var rel1 = raw(idH);
          EQ('B40cr-10 a bill that died after the invoice was written (entry left Billing): the retry finishes it on that invoice (no second); a bill that died before it: its entry is Open again after the next write', [died !== 'ok', stuck, rG.again === true, eG.st, eG.inv === rG.no, db.rows('Invoices').length - inv2, rel0, rel1].join('|'), 'true|Billing|true|Billed|true|1|Billing|Open');
        } catch (e) { eq('B40cr block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
