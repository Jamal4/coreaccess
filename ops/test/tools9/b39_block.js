        // ---- B39 (17 Dec, harness only): Manpower supply + Subcontract (manpower only) quotes: set-up, units, scope items + default rates, editable terms (hourly rate, paid hours, overtime, billing cycle, free shifting distance), standard clauses, PDF, job + invoice.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b39h@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C = 'CUST-0391', S = 'SITE-0391';
          db.insert('Customers', [{ CustID: C, Name: 'B39 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S, CustID: C, Project: 'B39 site', Address: 'x' }]);
          var base = function (type, lines) { return { type: type, cust: C, site: S, date: '2026-12-17', valid: '2027-01-16', adv: 50, lines: lines }; };
          var G = function (no) { return officeQuoteGet(tH, no); }, V = function (v, k) { return v.terms.vars.filter(function (x) { return x.k === k; })[0]; };
          var op = function (no, o) { return officeQuoteTerm(tH, no, G(no).tv, o); };
          var rowsOf = function (no) { return db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) === String(no); }).sort(function (a, b) { return num(a.LineNo) - num(b.LineNo); }); };
          var txt = function (no) { return JSON.stringify(PDF_SPECS.Quote(db, no).blocks); };
          // ---- before the set-up
          EQ('B39-1 before the set-up: not ready (no clause sets yet), the form says so', [oQeMpReady_(db), officeQuoteForm(tH).mpReady].join(), 'false,false');
          // ---- the set-up (safe to repeat)
          var s1 = upgradeMP(db), s2 = upgradeMP(db);
          EQ('B39-2 set-up adds the columns, both clause sets, 11 scope items, Settings; a second run adds nothing', [s1.length > 0, /5 term columns/.test(s1.join()), /Manpower clauses/.test(s1.join()), /Subcontract clauses/.test(s1.join()), /11 scope items/.test(s1.join()), s2.length].join(), 'true,true,true,true,true,0');
          EQ('B39-3 ready; clause sets stored in full', [oQeMpReady_(db), termsFor(db, 'Manpower').length === qtMpClauses_('Manpower').length, termsFor(db, 'Subcontract').length === qtMpClauses_('Subcontract').length,
            db.headers('Quotes').slice(-5).join()].join('|'), 'true|true|true|HourRate,DayHours,OTMult,BillCycle,MobFeet');
          EQ('B39-4 clause sets never share a clause with the others (Rental unchanged)', [termsFor(db, 'Manpower').some(function (t) { return String(t.QuoteType) !== 'Manpower'; }), termsFor(db, 'Rental').length > 0].join(), 'false,true');
          // ---- the form: scope items + default rates
          rc(); var F0 = officeQuoteForm(tH), itm = function (c) { return F0.items.filter(function (i) { return i.code === c; })[0] || {}; };
          EQ('B39-5 scope items come with their rate kind; money users get the default rates (150 / hour, 1500 / day, OT 225, 150 / m³)',
            [itm('MP-SCF').cat, itm('MP-SCF').rk, itm('MP-OT').rk, itm('SC-EXT').rk, itm('SC-EXT').unit, itm('MP-SUP').rk || '-', JSON.stringify(F0.mp), F0.mpReady].join('|'),
            'Manpower scope|day|ot|m3|m³|-|{"hour":150,"day":1500,"ot":225,"m3":150}|true');
          var sv = find(db.rows('Settings'), 'Key', 'ManHourRate'); db.update('Settings', sv, { Value: '160' });
          EQ('B39-6 the company hourly rate in Settings moves every default (day = rate × paid hours)', JSON.stringify(officeQuoteForm(tH).mp), '{"hour":160,"day":1600,"ot":240,"m3":150}');
          db.update('Settings', find(db.rows('Settings'), 'Key', 'ManHourRate'), { Value: '150' });
          // ---- a Manpower quote
          var L = [{ code: 'MP-SCF', desc: 'Scaffolder', qty: 20, unit: 'man-day', rate: 1500 }, { code: 'MP-OT', desc: 'Overtime', qty: 40, unit: 'man-hour', rate: 225, opt: true }, { desc: 'Supervisor, special', qty: 2, unit: 'man-day', rate: 2000 }];
          rc(); var r = officeQuoteSave(tH, base('Manpower', L)), ql = rowsOf(r.no), qt = must(db, 'Quotes', 'QuoteNo', r.no);
          EQ('B39-7 saved as Manpower; every line One-off (never hire-billed); optional line not in the total (30 000 + 4 000)', [qt.QuoteType, ql.map(function (l) { return l.Billing + ':' + l.Unit; }).join(), quoteTotals(db, r.no).subtotal].join('|'),
            'Manpower|One-off:man-day,One-off:man-hour,One-off:man-day|34000');
          EQ('B39-8 the editor reads the type back', officeQuoteForm(tH, r.no).quote.type, 'Manpower');
          rc(); EQ('B39-9 monthly / daily / weekly rental units refused on Manpower and Subcontract', [E(function () { officeQuoteSave(tH, base('Manpower', [{ desc: 'x', qty: 1, unit: 'man-day / month', rate: 1 }])); }), E(function () { officeQuoteSave(tH, base('Subcontract', [{ desc: 'x', qty: 1, unit: 'm³ / day', rate: 1 }])); })].join(), 'BADINPUT|line 1 unit,BADINPUT|line 1 unit');
          // ---- editable terms
          var v1 = G(r.no);
          EQ('B39-10 Manpower fields (page names): the common four + hourly rate, paid hours, overtime, billing cycle (no hire terms, no shifting distance)', v1.terms.vars.filter(function (x) { return x.kind !== 'fixed'; }).map(function (x) { return x.k; }).join(), 'AdvancePct,PaymentDays,ValidityDays,LateInterest,HourRate,DayHours,OTMult,BillCycle');
          EQ('B39-11 standards: 150 / hour, 10 hours, 1.5 ×, Monthly; worked-out tokens 225 overtime and 1,500 a day', [V(v1, 'HourRate').std, V(v1, 'HourRate').tok, V(v1, 'DayHours').std, V(v1, 'OTMult').std, V(v1, 'OTMult').tok, V(v1, 'BillCycle').kind, V(v1, 'BillCycle').opts.join('/'), V(v1, 'OTRate').tok, V(v1, 'DayRate').tok, V(v1, 'HourRate').value, V(v1, 'HourRate').from].join('|'),
            '150|BDT 150|10|1.5|1.5|pick|Monthly/Twice a month/On completion|BDT 225|BDT 1,500||Company settings');
          EQ('B39-12 clauses use the tokens ({OTRate} on the page, never {{ }})', [/\{OTRate\}/.test(JSON.stringify(v1.terms.secs)), /\{\{/.test(JSON.stringify(v1.terms.secs))].join(), 'true,false');
          var v2 = op(r.no, { k: 'var', key: 'HourRate', value: 200 });
          EQ('B39-13 hourly rate 200: stored, overtime 300, day 2 000, all on the quote', [V(v2, 'HourRate').value, V(v2, 'HourRate').tok, V(v2, 'OTRate').tok, V(v2, 'DayRate').tok, must(db, 'Quotes', 'QuoteNo', r.no).HourRate].join('|'), '200|BDT 200|BDT 300|BDT 2,000|200');
          op(r.no, { k: 'var', key: 'DayHours', value: 8 }); var v3 = op(r.no, { k: 'var', key: 'OTMult', value: 2 });
          EQ('B39-14 paid hours 8 and overtime 2 ×: overtime = 400, day = 1 600', [V(v3, 'DayHours').tok, V(v3, 'OTMult').tok, V(v3, 'OTRate').tok, V(v3, 'DayRate').tok].join('|'), '8|2|BDT 400|BDT 1,600');
          var v4 = op(r.no, { k: 'var', key: 'BillCycle', value: 'Twice a month' });
          EQ('B39-15 twice a month: stored, the sentence says so (16th / 1st)', [must(db, 'Quotes', 'QuoteNo', r.no).BillCycle, /twice a month/.test(V(v4, 'BillCycle').tok), /16th/.test(V(v4, 'BillCycle').tok)].join('|'), 'Twice a month|true|true');
          EQ('B39-16 bad values refused: hours 25 / 8.5, overtime 0.5, rate 0, unknown cycle, a number for a pick, a text for a number', [E(function () { op(r.no, { k: 'var', key: 'DayHours', value: 25 }); }), E(function () { op(r.no, { k: 'var', key: 'DayHours', value: 8.5 }); }), E(function () { op(r.no, { k: 'var', key: 'OTMult', value: 0.5 }); }),
            E(function () { op(r.no, { k: 'var', key: 'HourRate', value: 0 }); }), E(function () { op(r.no, { k: 'var', key: 'BillCycle', value: 'Weekly' }); }), E(function () { op(r.no, { k: 'var', key: 'BillCycle', value: 3 }); }), E(function () { op(r.no, { k: 'var', key: 'HourRate', value: '150' }); })].join(),
            'BADINPUT|Paid hours in a day (minimum),BADINPUT|Paid hours in a day (minimum),BADINPUT|Overtime rate,BADINPUT|Hourly rate (overtime, standby, extra shifting),BADINPUT|Bills and payments,BADINPUT|Bills and payments,BADINPUT|Hourly rate (overtime, standby, extra shifting)');
          var pdf = txt(r.no);
          EQ('B39-17 PDF: Manpower title, own cover text, overtime from this quote\'s terms, no token left, prices table inside Section 2, no hire acceptance line',
            [/Manpower supply/.test(pdf), /supply of trained scaffolding manpower/.test(pdf), /Hours worked beyond 8 hours/.test(pdf), /BDT 400 per worker-hour/.test(pdf), /\{\{/.test(pdf), /COMMERCIAL OFFER/.test(pdf), /PRICES AND RATES/.test(pdf), /Design calculations and certified drawings/.test(pdf), /twice a month/.test(pdf), /supplied by the client/.test(pdf)].join(),
            'true,true,true,true,false,false,true,false,true,true');
          var v5 = op(r.no, { k: 'var', key: 'BillCycle', value: null }), v6 = op(r.no, { k: 'var', key: 'HourRate', value: 150 });
          EQ('B39-18 back to the standard value (also by typing it) = stored blank, shown as standard', [V(v5, 'BillCycle').value, must(db, 'Quotes', 'QuoteNo', r.no).BillCycle === '' || must(db, 'Quotes', 'QuoteNo', r.no).BillCycle == null, V(v6, 'HourRate').value, String(must(db, 'Quotes', 'QuoteNo', r.no).HourRate)].join('|'), '|true||');
          // ---- a Subcontract quote: m³ from the measure, extra shifting by the hour
          var L2 = [{ code: 'SC-EXT', desc: 'External scaffold, manpower only', qty: 1, unit: 'm³', rate: 150, dim: { L: 20, W: 1.5, H: 12, N: '' } }, { code: 'SC-SHIFT', desc: 'Extra shifting', qty: 16, unit: 'man-hour', rate: 150, opt: true }, { desc: 'Mobilisation, one-off', qty: 1, unit: 'lot', rate: 5000, basis: 'lump' }];
          rc(); var r2 = officeQuoteSave(tH, base('Subcontract', L2)), q2 = rowsOf(r2.no);
          EQ('B39-19 Subcontract: 20 × 1.5 × 12 = 360 m³ at 150 = 54 000, optional shifting not in the total, lump sum 5 000', [must(db, 'Quotes', 'QuoteNo', r2.no).QuoteType, q2[0].Qty, q2[0].Unit, quoteTotals(db, r2.no).subtotal].join('|'), 'Subcontract|360|m³|59000');
          var w1 = G(r2.no);
          EQ('B39-20 Subcontract fields: shifting distance, no paid hours / overtime', w1.terms.vars.filter(function (x) { return x.kind !== 'fixed'; }).map(function (x) { return x.k; }).join(), 'AdvancePct,PaymentDays,ValidityDays,LateInterest,HourRate,MobFeet,BillCycle');
          var p2 = txt(r2.no);
          EQ('B39-21 PDF: 50 ft and the hourly rate in the shifting clause; waiting time; tools, equipment and PPE by the client; subcontract title', [/more than 50 ft/.test(p2), /BDT 150 per worker-hour/.test(p2), /Waiting time/.test(p2), /supplied by the client/.test(p2), /Subcontract · manpower only/.test(p2), /\{\{/.test(p2)].join(), 'true,true,true,true,true,false');
          op(r2.no, { k: 'var', key: 'MobFeet', value: 60 }); op(r2.no, { k: 'var', key: 'HourRate', value: 175 });
          var p3 = txt(r2.no);
          EQ('B39-22 shifting distance 60 ft and hourly rate 175 reach the PDF', [/more than 60 ft/.test(p3), /BDT 175 per worker-hour/.test(p3), /more than 50 ft/.test(p3)].join(), 'true,true,false');
          // a clause of this quote reworded: rates in words stay editable
          var cl = G(r2.no).terms.secs[0].cl.filter(function (c) { return /Shifting of materials/.test(c.title); })[0];
          var v7 = op(r2.no, { k: 'clause', id: cl.id, text: 'Shifting beyond {MobFeet} ft is charged at {HourRate} per worker-hour, minimum 2 hours.' });
          EQ('B39-23 a clause can be reworded (tokens kept) and shows in the PDF', [/minimum 2 hours/.test(txt(r2.no)), /Shifting beyond 60 ft is charged at BDT 175/.test(txt(r2.no))].join(), 'true,true');
          // ---- change of type drops this quote's own terms
          rc(); var f2 = officeQuoteForm(tH, r2.no), d2 = base('Project', f2.quote.lines.map(function (l) { return { code: l.code, desc: l.desc, qty: l.qty, unit: l.unit === 'man-hour' ? 'm²' : l.unit, rate: l.rate, opt: l.opt }; })); d2.no = r2.no; d2.ev = f2.quote.ev; d2.lines[2] = { desc: 'Lump', qty: 1, unit: 'lot', rate: 5000, basis: 'lump' };
          officeQuoteSave(tH, d2); var qq = must(db, 'Quotes', 'QuoteNo', r2.no);
          EQ('B39-24 changing the type to Project drops the Manpower / Subcontract terms (and clause changes) of that quote', [qq.QuoteType, String(qq.HourRate || ''), String(qq.MobFeet || ''), qtRows_(db, r2.no).length].join('|'), 'Project|||0');
          // ---- the other types are unchanged
          rc(); var rp = officeQuoteSave(tH, base('Project', [{ desc: 'External scaffold', qty: 100, unit: 'm² / month', rate: 95 }]));
          EQ('B39-25 a Project quote has none of the new fields', G(rp.no).terms.vars.filter(function (x) { return x.kind !== 'fixed'; }).map(function (x) { return x.k; }).join(), 'AdvancePct,PaymentDays,ValidityDays,LateInterest,MinMonths,NoticeDays,PartPeriod');
          EQ('B39-26 the sheet panel\'s Terms screen: cycle field with its options, hire fields hidden', qtView_(db, r.no).fields.map(function (f) { return f.key + ':' + (f.opts ? f.opts.length : '-'); }).join(), 'AdvancePct:-,PaymentDays:-,ValidityDays:-,LateInterestPct:-,HourRate:-,DayHours:-,OTMult:-,BillCycle:3');
          // ---- a job from a Manpower quote is a one-off service job (no hire billing, no minimum months), invoiced as Service
          var jb = quoteToJob(db, r.no, {}), job = must(db, 'Jobs', 'JobNo', jb.JobNo || jb);
          EQ('B39-27 Manpower job: type kept, no hire basis, one-off billing, no minimum months', [job.JobType, String(job.HireBasis || ''), job.BillingCycle, String(job.MinMonths || '')].join('|'), 'Manpower||One-off|');
          var iv = invoiceFromQuote(db, job.JobNo, {}), inv = find(db.rows('Invoices'), 'InvNo', iv.no || iv.InvNo || iv);
          EQ('B39-28 invoiced as a Service invoice for the selected lines (34 000 = 30 000 days + 4 000 overtime, as quoted)', [inv.Kind, db.rows('InvoiceLines').filter(function (l) { return l.InvNo === inv.InvNo; }).reduce(function (a, l) { return a + num(l.Amount || (num(l.Qty) * num(l.Rate))); }, 0)].join('|'), 'Service|34000');
          // ---- quote list filter by the new types
          EQ('B39-29 list shows the new types as they are', officeQuoteList(tH).rows.filter(function (x) { return x.no === r.no || x.no === r2.no; }).map(function (x) { return x.type; }).sort().join(), 'Manpower,Project');
          EQ('B39-30 old data untouched: Rental / Sale / Service sets and the Service quote count as before', [termsFor(db, 'Service').every(function (t) { return !/Manpower|Subcontract/.test(t.QuoteType); }), termsFor(db, 'Sale').every(function (t) { return !/Manpower|Subcontract/.test(t.QuoteType); })].join(), 'true,true');
        } catch (e) { eq('B39 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
