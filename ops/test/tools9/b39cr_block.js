        // ---- B39 CodeRabbit round (17 Dec, harness only): one check per fix of the review of PR #77.
        // CR-1 close-job check counts the new types, CR-2 the server needs the set-up before a new-type quote is saved, CR-3 officeManpowerSetup is editor-only, CR-4 sheet-panel save: new types One-off only, CR-5 panel default One-off
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b39cr@t.com', rc = function () { e5.cdel('OQEW:' + em); e5.cdel('OSG_N:' + em); }, tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var C = 'CUST-0391', S = 'SITE-0391', base = function (type, lines) { return { type: type, cust: C, site: S, date: '2026-12-17', valid: '2027-01-16', adv: 50, lines: lines }; };
          // CR-1: an uninvoiced Manpower / Subcontract job still has its quote to bill, so it cannot be closed as "nothing open"
          var mkJob = function (no) { quoteToJob(db, no, {}); return find(db.rows('Jobs'), 'QuoteNo', no); }; // by quote no.: the harness counters can repeat an old job no.
          rc(); var m1 = officeQuoteSave(tH, base('Manpower', [{ desc: 'Scaffolder', qty: 5, unit: 'man-day', rate: 1500 }])), j1 = mkJob(m1.no);
          rc(); var s1 = officeQuoteSave(tH, base('Subcontract', [{ desc: 'External scaffold', qty: 10, unit: 'm³', rate: 150 }])), j2 = mkJob(s1.no);
          var billTxt = function (j) { return JSON.stringify(oB14Set_(db, j, '2026-12-20', true)); };
          EQ('B39cr-1 (B40) an unbilled Manpower and an unbilled Subcontract job with no timesheet entries each show "no timesheet entries billed yet" in the settlement (never "quote not invoiced")', [/no timesheet entries billed yet/.test(billTxt(j1)), /no timesheet entries billed yet/.test(billTxt(j2)), /quote .* not invoiced yet/.test(billTxt(j1))].join(), 'true,true,false');
          // CR-2: the server refuses a Manpower / Subcontract save while the set-up has not run (the picker alone is not enough)
          var k2 = oQeMpReady_; oQeMpReady_ = function () { return false; };
          try { rc(); var r2 = E(function () { officeQuoteSave(tH, base('Subcontract', [{ desc: 'x', qty: 1, unit: 'm³', rate: 1 }])); }), r3 = E(function () { officeQuoteSave(tH, base('Project', [{ desc: 'x', qty: 1, unit: 'm² / month', rate: 1 }])); }); } finally { oQeMpReady_ = k2; }
          EQ('B39cr-2 no set-up: a Subcontract save is refused by the server; a Project save is not affected', [r2, r3].join(), 'BADINPUT|manpower set-up not run,ok');
          // CR-3: the set-up function runs only for the person running the script (editor), never for a web-app visitor or a blank user
          var ka = __active, ke = oEnv_, o1, o2, o3; oEnv_ = function () { throw new Error('STOP'); }; // past the gate = the next call is oEnv_: stop there, nothing is written
          try { __active = 'visitor@t.com'; o1 = E(function () { officeManpowerSetup(); }); __active = ''; o2 = E(function () { officeManpowerSetup(); }); __active = 'info.coreaccess@gmail.com'; o3 = E(function () { officeManpowerSetup(); }); } finally { __active = ka; oEnv_ = ke; }
          EQ('B39cr-3 officeManpowerSetup: a visitor and a blank user are refused (EDITOR_ONLY); the script runner gets past the gate', [o1, o2, o3].join(), 'EDITOR_ONLY,EDITOR_ONLY,STOP');
          // CR-4: the sheet panel save: Manpower / Subcontract lines are One-off only (what the server accepts); Rental keeps Monthly
          var ln = function (b, mo) { return [{ Description: 'Scaffolder', Unit: 'man-day', Qty: 1, Rate: 1500, Billing: b, Months: mo }]; };
          EQ('B39cr-4 sheet save: Monthly refused on Manpower and Subcontract, One-off accepted; Rental Monthly still accepted', [/billed One-off/.test(E(function () { uiQuoteLines_(db, ln('Monthly', 1), 'Manpower'); })), /billed One-off/.test(E(function () { uiQuoteLines_(db, ln('Monthly', 1), 'Subcontract'); })),
            E(function () { uiQuoteLines_(db, ln('One-off', ''), 'Manpower'); }), E(function () { uiQuoteLines_(db, [{ Description: 'x', Unit: 'pc', Qty: 1, Rate: 1, Billing: 'Monthly', Months: 1 }], 'Rental'); })].join(), 'true,true,ok,ok');
          // CR-5: the sheet panel's new-line default
          EQ('B39cr-5 sheet panel: a fresh Manpower / Subcontract line defaults to One-off, Rental to Monthly', [/t==='Sale'\|\|t==='Manpower'\|\|t==='Subcontract'\)\?'One-off':'Monthly'/.test(String(QF1B_PANEL_)), /\(t==='Sale'\?'One-off'/.test(String(QF1B_PANEL_))].join(), 'true,false');
          // TEST 17 Dec: the strict Terms.QuoteType / Items dropdowns accept the new values before upgradeMP writes its rows
          var ea0 = ensureAllowed_, ss0 = db.ss, calls = []; ensureAllowed_ = function (d, t, c, v) { calls.push(t + '.' + c + ':' + v.join('|')); return []; };
          try { db.ss = db.ss || {}; upgradeMP(db); } catch (e6) { calls.push('threw ' + String(e6 && e6.message || e6).slice(0, 80)); } finally { ensureAllowed_ = ea0; db.ss = ss0; }
          EQ('B39cr-6 upgradeMP widens Terms.QuoteType, Items.Category and Items.Unit before writing', [calls[0], calls[1], calls[2]].join(' ; '), 'Terms.QuoteType:Manpower|Subcontract ; Items.Category:Manpower scope|Subcontract scope ; Items.Unit:man-day|man-hour|man-month|m³');
        } catch (e) { eq('B39cr block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
