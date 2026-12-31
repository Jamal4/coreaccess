        // ---- B54 (31 Dec, harness only): workers / supervisors per man-day or man-hour on a Project quote; the No. heading on the price table.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = 'b54h@t.com', tH = add(em, { AC: 3, SC: 2, PR: 3, YW: 3 }), C = 'CUST-0541', S = 'SITE-0541';
          upgradeMP(db);
          db.insert('Customers', [{ CustID: C, Name: 'B54 Client', PaymentDays: 10, Status: 'Active' }]); db.insert('Sites', [{ SiteID: S, CustID: C, Project: 'B54 site', Address: 'x' }]);
          e5.cdel('OQEW:' + em);
          var r = officeQuoteSave(tH, { type: 'Project', cust: C, site: S, date: '2026-12-31', valid: '2027-01-30', adv: 50, lines: [{ code: 'MP-SCF', desc: 'Scaffolder', qty: 10, unit: 'man-day', rate: 1500 }, { code: 'MP-SUP', desc: 'Supervisor / foreman', qty: 8, unit: 'man-hour', rate: 250 }] });
          var ql = db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) === String(r.no); });
          EQ('B54-1 a Project quote keeps man-day and man-hour lines, one-off, total 17 000', [ql.map(function (l) { return l.ItemCode + ':' + l.Unit + ':' + l.Billing; }).join(), quoteTotals(db, r.no).subtotal].join('|'), 'MP-SCF:man-day:One-off,MP-SUP:man-hour:One-off|17000');
          var g = PDF_SPECS.Quote(db, r.no).blocks.filter(function (b) { return b.t === 'grid'; })[0];
          EQ('B54-2 the No. column is wide enough for its heading, table width unchanged', [g.cols[0].h, g.cols[0].w, g.cols.reduce(function (a, c) { return a + c.w; }, 0)].join(), 'No.,30,482');
        } catch (x) { eq('B54 block ran (after ' + LAST + ')', String(x && x.message || x), ''); } }());
