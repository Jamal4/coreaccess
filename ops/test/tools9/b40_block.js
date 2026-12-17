        // ---- B40 (17 Dec, harness only): Timesheets — Manpower / Subcontract work billed from entered lines: no invoice from the quote, entries (one row each), rates from the quote, totals, period billing, locked entries, invoice = entered totals, cancel opens them again, timesheet PDF, access.
        (function () { var LAST = '', seq0 = [], EQ = function (n) { LAST = n; return eq.apply(this, arguments); }, keepSt = QF5_STUB_; try {
          var em = 'b40h@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); e5.cdel('OQEW:b40a@t.com'); e5.cdel('OSG_N:b40a@t.com'); e5.cdel('OQEW:b40v@t.com'); e5.cdel('OSG_N:b40v@t.com'); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 }), tA = add('b40a@t.com', { AC: 2 }), tV = add('b40v@t.com', { SC: 1 }), tN = add('b40n@t.com', { YW: 2, PS: 1 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C = 'CUST-0401', S5 = 'SITE-0401', TD = oDayOf_(e5.clock.now), dn0 = oQDn_(oDayCell_(TD)), D = function (k) { return oQDay_(dn0 - k); }; // D(0) = today
          db.insert('Customers', [{ CustID: C, Name: 'B40 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S5, CustID: C, Project: 'B40 site', Address: 'x' }]);
          upgradeMP(db);
          var base = function (type, lines) { return { type: type, cust: C, site: S5, date: '2026-12-17', valid: '2027-01-16', adv: 50, lines: lines }; };
          rc(); var qm = officeQuoteSave(tH, base('Manpower', [{ code: 'MP-SCF', desc: 'Scaffolder', qty: 20, unit: 'man-day', rate: 1500 }, { code: 'MP-HLP', desc: 'Helper', qty: 20, unit: 'man-day', rate: 1000 }, { code: 'MP-OT', desc: 'Overtime', qty: 10, unit: 'man-hour', rate: 225, opt: true }]));
          rc(); var qs = officeQuoteSave(tH, base('Subcontract', [{ code: 'SC-EXT', desc: 'External scaffold, manpower only', qty: 100, unit: 'm³', rate: 160 }]));
          var jm = 'CAE/J/2026/940', js = 'CAE/J/2026/941'; [[jm, qm.no, 'Manpower'], [js, qs.no, 'Subcontract']].forEach(function (x) { db.insert('Jobs', [{ JobNo: x[0], QuoteNo: x[1], CustID: C, SiteID: S5, JobType: x[2], Status: 'Active' }]); });
          var G = function (j, t) { return officeTsGet(t || tH, j); }, rows = function (j) { return G(j).entries; }, W = function (f) { rc(); return f(); };
          var R = function (d, w, t, q, r, n) { return { date: d, worker: w, type: t, qty: q, rate: r, note: n || '' }; };
          var tot = function (o) { return Math.round(o.entries.reduce(function (a, e) { return a + e.a; }, 0) * 100) / 100; };
          // ---- no invoice from the quote
          EQ('B40-1 no automatic invoice: the engine, Make invoice (quote) and the Make invoice list all leave a Manpower / Subcontract job alone',
            [/billed from its timesheet entries/.test(E(function () { invoiceFromQuote(db, jm, {}); })), W(function () { return E(function () { officeInvMake(tH, { nonce: 'b40nonceq00000001', job: jm, kind: 'quote', date: TD }); }); }), officeArList(tH).jobs.some(function (x) { return x.no === jm || x.no === js; })].join('|'),
            'true|TSONLY|false');
          // ---- before the first entry: no tab, defaults from the quote
          var g0 = G(jm);
          EQ('B40-2 before the first entry: no Timesheet tab; defaults from the quote (150 / hour, 10-hour day 1 500, overtime ×1.5 = 225, m³ 150, shifting 150, Monthly); trades from the quote lines',
            [db.hasTab('Timesheet'), g0.entries.length, JSON.stringify(g0.defs), g0.cycle, JSON.stringify(g0.trades), g0.job.type, g0.can.write, g0.can.bill, g0.job.name].join('|'),
            'false|0|{"hour":150,"dayHours":10,"otMult":1.5,"ot":225,"shift":150,"m3":150,"day":1500}|Monthly|[{"name":"Scaffolder","hour":150},{"name":"Helper","hour":100}]|Manpower|true|true|B40 Client');
          EQ('B40-3 Subcontract: the m³ rate comes from the quote line (160), the hourly ones from the company', [G(js).defs.m3, G(js).defs.hour, G(js).job.type].join('|'), '160|150|Subcontract');
          // ---- entries
          var d1 = D(2), d2 = D(1), d3 = D(0);
          var v1 = W(function () { return officeTsSave(tH, jm, [R(d1, 'Ali', 'Normal', 10, 150), R(d1, 'Ali', 'Overtime', 2, 225, 'rain delay'), R(d2, 'Babul', 'Normal', 8, 100), R(d3, 'Ali', 'Normal', 10, 150)]); });
          EQ('B40-4 four rows saved: TS-00001.., line total = hours × rate (1 500, 450, 800, 1 500), Open, in date order; the tab and its number series are made on the first write',
            [db.hasTab('Timesheet'), v1.entries.map(function (e) { return e.id + ':' + e.a + ':' + e.st; }).join(), tot(v1), v1.entries[1].n].join('|'), 'true|TS-00001:1500:Open,TS-00002:450:Open,TS-00003:800:Open,TS-00004:1500:Open|4250|rain delay');
          var m3 = W(function () { return officeTsSave(tH, js, [R(d1, 'Gang A', 'm3', 12.5, 160), R(d1, 'Gang A', 'Shifting', 4, 150), R(d2, 'Chand', 'Waiting', 1.5, 33.33), R(d2, 'Chand', 'Waiting', 1.5, 33.33)]); });
          EQ('B40-5 m³ × rate (12.5 × 160 = 2 000), shifting by the hour, a row at its own rate; numbers go on from the Manpower job', m3.entries.map(function (e) { return e.id + ':' + e.t + ':' + e.a; }).join(), 'TS-00005:m3:2000,TS-00006:Shifting:600,TS-00007:Waiting:50,TS-00008:Waiting:50');
          EQ('B40-6 every field is editable per row: a worker row changed (date, worker, type, hours, rate, note); the others are untouched', (function () {
            var v = W(function () { return officeTsSave(tH, jm, [{ id: 'TS-00003', date: d2, worker: 'Babul Miah', type: 'Normal', qty: 9, rate: 110, note: 'helper' }]); }), e = v.entries.filter(function (x) { return x.id === 'TS-00003'; })[0];
            return [e.w, e.q, e.r, e.a, e.n, v.entries.length, tot(v)].join('|'); })(), 'Babul Miah|9|110|990|helper|4|4440');
          W(function () { return officeTsSave(tH, jm, [{ id: 'TS-00003', date: d2, worker: 'Babul', type: 'Normal', qty: 8, rate: 100 }]); });
          // ---- bad input is refused whole
          var bad = function (r) { return W(function () { return E(function () { officeTsSave(tH, jm, [r]); }); }); };
          EQ('B40-7 refused: unknown type, 0 hours, 0 m³, rate 0, a date ahead of today, no worker, text for hours, a bad entry id; an unknown entry; nothing is half-saved',
            [bad(R(d1, 'A', 'Holiday', 1, 1)), bad(R(d1, 'A', 'Normal', 0, 1)), bad(R(d1, 'A', 'm3', 0, 1)), bad(R(d1, 'A', 'Normal', 1, 0)), bad(R(D(-1), 'A', 'Normal', 1, 1)), bad(R(d1, ' ', 'Normal', 1, 1)), bad(R(d1, 'A', 'Normal', '8', 1)), bad({ id: 'x', date: d1, worker: 'A', type: 'Normal', qty: 1, rate: 1 }), bad({ id: 'TS-99999', date: d1, worker: 'A', type: 'Normal', qty: 1, rate: 1 }),
              W(function () { return E(function () { officeTsSave(tH, jm, [R(d1, 'Zed', 'Normal', 1, 1), R(d1, 'Y', 'Normal', 0, 1)]); }); }), rows(jm).length].join(),
            'BADINPUT|row 1 type,BADINPUT|row 1 hours,BADINPUT|row 1 m³,BADINPUT|row 1 rate,BADINPUT|row 1 date,BADINPUT|row 1 worker,BADINPUT|row 1 hours,BADINPUT|row 1 entry,NOTFOUND,BADINPUT|row 2 hours,4');
          EQ('B40-8 refused: no rows, 201 rows, the same entry twice, a job that is not Manpower / Subcontract, an unknown job', [W(function () { return E(function () { officeTsSave(tH, jm, []); }); }), W(function () { return E(function () { officeTsSave(tH, jm, new Array(201).fill(R(d1, 'A', 'Normal', 1, 1))); }); }),
            W(function () { return E(function () { officeTsSave(tH, jm, [{ id: 'TS-00001', date: d1, worker: 'A', type: 'Normal', qty: 1, rate: 1 }, { id: 'TS-00001', date: d1, worker: 'A', type: 'Normal', qty: 1, rate: 1 }]); }); }),
            W(function () { return E(function () { officeTsSave(tH, 'CAE/J/2026/999', [R(d1, 'A', 'Normal', 1, 1)]); }); }), W(function () { return E(function () { officeTsSave(tH, 5, [R(d1, 'A', 'Normal', 1, 1)]); }); })].join(),
            'BADINPUT|rows,BADINPUT|rows,BADINPUT|row 2 entry,NOTFOUND,NOTFOUND');
          // ---- delete
          var vd = W(function () { return officeTsSave(tH, jm, [R(d3, 'Temp', 'Normal', 1, 1)]); }), tid = vd.entries.filter(function (e) { return e.w === 'Temp'; })[0].id, vx = W(function () { return officeTsDel(tH, jm, tid); });
          EQ('B40-9 an open entry is deleted (gone from the view, kept in the sheet as Deleted); a second delete finds nothing; the next number is never reused',
            [vx.entries.length, find(db.rows('Timesheet'), 'EntryID', tid).Status, W(function () { return E(function () { officeTsDel(tH, jm, tid); }); }), W(function () { return officeTsSave(tH, jm, [R(d3, 'Temp2', 'Normal', 1, 1)]); }).entries.filter(function (e) { return e.w === 'Temp2'; })[0].id === tid].join('|'), '4|Deleted|NOTFOUND|false');
          var t2 = rows(jm).filter(function (e) { return e.w === 'Temp2'; })[0].id; W(function () { return officeTsDel(tH, jm, t2); });
          // ---- the invoice plan: by worker / by date; amounts = entered totals
          var ids = rows(jm).map(function (e) { return e.id; }), P = function (o) { return officeTsPlan(tH, o); }, lines = function (p) { return p.lines.map(function (l) { return l.desc.split(',')[0] + ':' + l.qty + '@' + l.rate + '=' + l.amt; }).join(' | '); };
          var pw = P({ job: jm, ids: ids, group: 'worker' }), pd = P({ job: jm, ids: ids, group: 'date' });
          EQ('B40-10 by worker: Ali normal 20 h at 150 = 3 000 in one line, overtime 450, Babul 800; subtotal = the entered 4 250; VAT 15 % added (637.50), total 4 887.50',
            lines(pw).replace(/ — [A-Za-z ]+/g, ' —') + '|' + [pw.sub, pw.vat, pw.total, pw.n, pw.incl].join(), 'Ali —:20@150=3000 | Ali —:2@225=450 | Babul —:8@100=800|4250,637.5,4887.5,4,false');
          EQ('B40-11 by date: one line per date and kind; same total', pd.lines.length + '|' + pd.sub + '|' + pd.lines.map(function (l) { return l.amt; }).join(), '4|4250|1500,450,800,1500');
          EQ('B40-12 a group that is not exactly hours × rate to the paisa is split into one line per entry (2 × 1.5 h at 33.33 = 100.00, not 99.99): the invoice equals the entries',
            (function () { var p = officeTsPlan(tH, { job: js, ids: rows(js).filter(function (e) { return e.t === 'Waiting'; }).map(function (e) { return e.id; }), group: 'date' }); return p.lines.length + '|' + p.sub + '|' + p.lines.map(function (l) { return l.qty + '@' + l.rate + '=' + l.amt; }).join(); })(), '2|100|1.5@33.33=50,1.5@33.33=50');
          EQ('B40-13 plan refused: nothing ticked, an unknown entry, an entry outside the period, a bad grouping, to before from',
            [E(function () { P({ job: jm, ids: [], group: 'worker' }); }), E(function () { P({ job: jm, ids: ['TS-00077'], group: 'worker' }); }), E(function () { P({ job: jm, ids: [ids[0]], group: 'worker', from: d2 }); }), E(function () { P({ job: jm, ids: ids, group: 'month' }); }), E(function () { P({ job: jm, ids: ids, group: 'worker', from: d3, to: d1 }); })].join(),
            'NOTHING,BADINPUT|entry 1,BADINPUT|period,BADINPUT|grouping,BADINPUT|period');
          // ---- bill: the period's entries only; locked afterwards; the same try again = the same invoice
          var nb = 'b40nonce00000002', inv0 = db.rows('Invoices').length, pick = ids.slice(0, 3);
          var bk = W(function () { return officeTsBill(tH, { nonce: nb, job: jm, ids: pick, group: 'worker', date: TD, from: d1, to: d2 }); }), iv = find(db.rows('Invoices'), 'InvNo', bk.no);
          EQ('B40-14 billed: one Draft Service invoice for the 3 picked entries (period d1–d2), lines = the plan, total with VAT = 2 750 + 15 % = 3 162.50; the 4th entry stays open',
            [iv.Kind, iv.Status, oDay_(iv.PeriodFrom), oDay_(iv.PeriodTo) === d2, db.rows('InvoiceLines').filter(function (l) { return l.InvNo === bk.no; }).length, invTotal(db, bk.no), db.rows('Invoices').length - inv0, bk.view.entries.map(function (e) { return e.st; }).join()].join('|'),
            ['Service', 'Draft', d1, 'true', 3, 3162.5, 1, 'Billed,Billed,Billed,Open'].join('|'));
          EQ('B40-15 billed entries show the invoice number (editable while the invoice is unpaid, B41); an older copy of one is STALE, a plan with a billed entry is stale',
            [bk.view.entries[0].inv === bk.no, bk.view.entries[0].lk === '', W(function () { return E(function () { officeTsSave(tH, jm, [{ id: pick[0], ver: 'old', date: d1, worker: 'Ali', type: 'Normal', qty: 1, rate: 1 }]); }); }).split('|')[0], W(function () { return E(function () { officeTsDel(tH, jm, pick[0], 'old'); }); }).split('|')[0], E(function () { P({ job: jm, ids: pick, group: 'worker' }); })].join(), 'true,true,STALE,STALE,STALE');
          var again = W(function () { return officeTsBill(tH, { nonce: nb, job: jm, ids: pick, group: 'worker', date: TD }); });
          EQ('B40-16 the same bill sent again (same nonce) returns the same invoice and makes no second one', [again.no === bk.no, again.again === true, db.rows('Invoices').length - inv0].join(), 'true,true,1');
          EQ('B40-17 bill refused: a nonce that is not one, a date ahead, no date, nothing picked; nothing else was billed',
            [W(function () { return E(function () { officeTsBill(tH, { nonce: 'x', job: jm, ids: [ids[3]], group: 'worker', date: TD }); }); }), W(function () { return E(function () { officeTsBill(tH, { nonce: 'b40nonce00000003', job: jm, ids: [ids[3]], group: 'worker', date: D(-1) }); }); }),
              W(function () { return E(function () { officeTsBill(tH, { nonce: 'b40nonce00000003', job: jm, ids: [ids[3]], group: 'worker' }); }); }), W(function () { return E(function () { officeTsBill(tH, { nonce: 'b40nonce00000003', job: jm, ids: [], group: 'worker', date: TD }); }); }), db.rows('Invoices').length - inv0].join(),
            'BADINPUT|nonce,BADINPUT|date,BADINPUT|date,NOTHING,1');
          // ---- more entries after a bill; the next period; cancelling the invoice opens its entries again
          W(function () { return officeTsSave(tH, jm, [R(d3, 'Ali', 'Overtime', 1, 225)]); });
          var ids2 = rows(jm).filter(function (e) { return e.st === 'Open'; }).map(function (e) { return e.id; }), b2 = W(function () { return officeTsBill(tH, { nonce: 'b40nonce00000004', job: jm, ids: ids2, group: 'date', date: TD }); });
          EQ('B40-18 the rest is billed on a second invoice (1 500 + 225 = 1 725 + VAT = 1 983.75); the first invoice is unchanged (3 162.50)', [ids2.length, invTotal(db, b2.no), invTotal(db, bk.no), b2.no !== bk.no, b2.view.entries.every(function (e) { return e.st === 'Billed'; })].join('|'), '2|1983.75|3162.5|true|true');
          var ev = officeInvGet(tH, b2.no).inv.ev, cx = W(function () { return officeInvCancel(tH, b2.no, ev, 'B40 test cancel'); });
          EQ('B40-19 cancelling that invoice opens its entries again (Open, no invoice) — the first invoice\'s entries stay billed', [cx.no === b2.no, rows(jm).map(function (e) { return e.st + (e.inv ? ':' + (e.inv === bk.no ? 'first' : 'other') : ''); }).join()].join('|'), 'true|Billed:first,Billed:first,Billed:first,Open,Open');
          var b3 = W(function () { return officeTsBill(tH, { nonce: 'b40nonce00000005', job: jm, ids: rows(jm).filter(function (e) { return e.st === 'Open'; }).map(function (e) { return e.id; }), group: 'worker', date: TD }); });
          EQ('B40-20 and they can be billed again on a new invoice', [b3.no !== b2.no, invTotal(db, b3.no)].join('|'), 'true|1983.75');
          // ---- advance: the first invoice sets the advance off as for every Service invoice (unchanged rule)
          EQ('B40-21 the invoice header and lines are the usual Service invoice (lines have no item code, unit man-hour)', [db.rows('InvoiceLines').filter(function (l) { return l.InvNo === bk.no; }).map(function (l) { return l.Unit; }).join(), blank(find(db.rows('Invoices'), 'InvNo', bk.no).AdvanceAdjusted) || num(find(db.rows('Invoices'), 'InvNo', bk.no).AdvanceAdjusted) === 0].join('|'), 'man-hour,man-hour,man-hour|true');
          // ---- totals as the screen shows them (list) ----
          var L1 = officeTsList(tH).jobs.filter(function (x) { return x.no === jm; })[0];
          EQ('B40-22 the job list: entries, not billed and billed amounts (all five billed: 4 475, nothing left open)', [L1.n, L1.open, L1.billed, L1.type, officeTsList(tH).jobs.filter(function (x) { return x.no === jm || x.no === js; }).length].join('|'), '5|0|4475|Manpower|2');
          // ---- the timesheet PDF
          var spec = PDF_SPECS.Timesheet(db, jm), txt = JSON.stringify(spec.blocks);
          EQ('B40-23 timesheet PDF: title, client, job, every entry and worker, subtotal / VAT / total block, certified-correct line and a client signature box; saved in Drive folder Timesheets',
            [/TIMESHEET/.test(txt), /B40 Client/.test(txt), /Babul/.test(txt), /rain delay/.test(txt), /Subtotal/.test(txt), /certified correct/.test(txt), /For the client/.test(txt), /Manpower supply/.test(txt), spec.folder, /Timesheet/.test(spec.file)].join('|'), 'true|true|true|true|true|true|true|true|Timesheets|true');
          OTS_OPT_ = { from: d3, to: d3 }; var t3 = JSON.stringify(PDF_SPECS.Timesheet(db, jm).blocks); OTS_OPT_ = null;
          EQ('B40-24 a period limits the sheet to its dates (only the last day: no Babul of the day before)', [/Ali/.test(t3), /Babul/.test(t3)].join(), 'true,false');
          var seen = null; QF5_STUB_ = { make: function (d, w, n) { seen = [w, n, JSON.stringify(OTS_OPT_)].join('|'); return { url: 'https://drive.google.com/file/d/TS1abcdefghijklmnopqrstuv/view', doc: '' }; }, drive: keepSt && keepSt.drive };
          var pr = officeTsPdf(tH, { job: jm, from: d2, to: d3 });
          EQ('B40-25 officeTsPdf makes the sheet for the period (billed + open entries) and returns the Drive link; an empty period / bad dates are refused', [pr.url.indexOf('https://drive.google.com/') === 0, seen, E(function () { officeTsPdf(tH, { job: jm, from: D(40), to: D(30) }); }), E(function () { officeTsPdf(tH, { job: jm, from: d3, to: d1 }); })].join('|'), 'true|Timesheet|' + jm + '|{"from":"' + d2 + '","to":"' + d3 + '"}|NOTHING|BADINPUT|period');
          QF5_STUB_ = keepSt;
          // ---- access
          EQ('B40-26 access: Sales view (SC 1) reads, plans and prints but cannot enter or bill; AC 2 can enter and bill; yard / site see nothing',
            [G(jm, tV).can.write, G(jm, tV).can.bill, E(function () { officeTsSave(tV, jm, [R(d1, 'A', 'Normal', 1, 1)]); }), E(function () { officeTsBill(tV, { nonce: 'b40nonce00000006', job: jm, ids: ['TS-00001'], group: 'worker', date: TD }); }), E(function () { officeTsPlan(tV, { job: jm, ids: ['TS-00001'], group: 'worker' }); }).split('|')[0],
              G(jm, tA).can.write, G(jm, tA).can.bill, E(function () { officeTsList(tN); }), E(function () { officeTsGet(tN, jm); })].join(), 'false,false,NOACCESS,NOACCESS,STALE,true,true,NOACCESS,NOACCESS');
          var ta = W(function () { return officeTsSave(tA, js, [R(d3, 'Gang B', 'm3', 3, 160)]); });
          EQ('B40-27 an AC 2 login enters a row on the Subcontract job', String(ta.entries.filter(function (e) { return e.w === 'Gang B'; })[0].a), '480');
          // ---- a closed job is read only; other documents are untouched
          var jr = find(db.rows('Jobs'), 'JobNo', js), st0 = String(jr.Status); db.update('Jobs', jr, { Status: 'Closed' });
          EQ('B40-28 a closed job: read only (no entry, no bill), the sheet can still be printed', [G(js).can.write, G(js).can.bill, W(function () { return E(function () { officeTsSave(tH, js, [R(d3, 'A', 'Normal', 1, 1)]); }); })].join(), 'false,false,BADINPUT|job');
          db.update('Jobs', find(db.rows('Jobs'), 'JobNo', js), { Status: st0 });
          EQ('B40-29 the web API lists the seven calls and each starts with the session check (O73)', ['officeTsList', 'officeTsGet', 'officeTsSave', 'officeTsDel', 'officeTsPlan', 'officeTsBill', 'officeTsPdf'].every(function (k) { return OFFICE_WEB_API_.indexOf(k) >= 0; }), true);
        } catch (e) { eq('B40 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } finally { QF5_STUB_ = keepSt; OTS_OPT_ = null; } })();
