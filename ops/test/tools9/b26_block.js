        // ---- Batch 26a (2 Dec, harness only): B26-1 paged list (officeTblPage), B26-2 rights, B26-3 list PDF, B26-4 export, B26-5 wiring
        (function () { var J = JSON.stringify, keepDrv = B26_DRV_, got = [];
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var t6 = add('b26d@t.com', oDir_()), t6y = add('b26y@t.com', { YW: 1 });
          try {
            // B26-1 paged list
            for (var i = 0; i < 6; i++) db.insert('Quotes', { QuoteNo: 'CAE/Q/2026/986' + i, Rev: 0, QuoteType: i % 2 ? 'Sale' : 'Rental', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: i < 4 ? 'Draft' : 'Sent', QuoteDate: new Date(2026, 9 + (i % 2), 10 + i), Subject: 'B26 quote ' + i });
            var all = officeQuoteList(t6), A = all.rows, p0 = officeTblPage(t6, 'officeQuoteList', [], { n: 3, d: 'date' });
            eq('B26-1a same answer as the list call, rows cut to the latest 3 (by date), counts of the whole list', [J(Object.keys(p0).filter(function (k) { return k !== '_tb'; }).sort()) === J(Object.keys(all).sort()), p0.rows.length, p0._tb.rows.all === A.length, p0._tb.rows.n === A.length,
              p0.rows.every(function (r, j) { return !j || String(p0.rows[j - 1].date) >= String(r.date); }), String(p0.rows[0].date) === A.map(function (r) { return String(r.date); }).sort().pop()].join('|'), 'true|3|true|true|true|true');
            var p1 = officeTblPage(t6, 'officeQuoteList', [], { n: 50, q: 'q/2026/986 cae', c: 'status', f: { type: 'Sale' }, s: ['total'], g: 'date', gm: 1 });
            var mq = A.filter(function (r) { return /CAE\/Q\/2026\/986/.test(r.no); });
            eq('B26-1b search on the server: every word, any case, any field; counts by status ignore no other filter but their own; filter type = Sale',
              [p1._tb.rows.q, mq.length, p1.rows.length, p1.rows.every(function (r) { return r.type === 'Sale'; }), J(p1._tb.rows.c)].join('|'), [mq.length, mq.length, 3, true, J({ Draft: 2, Sent: 1 })].join('|'));
            var p2 = officeTblPage(t6, 'officeQuoteList', [], { q: 'Q/2026/986', c: 'type', f: { type: 'Sale', status: ['Draft'] } });
            eq('B26-1c a chip\'s own counts ignore its own filter (type counts with status = Draft): Rental 2 / Sale 2; rows = 2', [J(p2._tb.rows.c), p2.rows.length].join('|'), J({ Rental: 2, Sale: 2 }) + '|2');
            var p3 = officeTblPage(t6, 'officeQuoteList', [], { q: 'Q/2026/986', x: { status: ['Draft'] } });
            eq('B26-1d left out: status Draft -> the 2 Sent ones', [p3.rows.length, p3.rows.every(function (r) { return r.status === 'Sent'; })].join('|'), '2|true');
            var mon = {}; mq.filter(function (r) { return r.type === 'Sale'; }).forEach(function (r) { var k = String(r.date).slice(0, 7); mon[k] = (mon[k] || 0) + 1; });
            eq('B26-1e groups on the server: month of the date, counts over every match (not the page); totals per group', [J(Object.keys(p1._tb.rows.g).sort()) === J(Object.keys(mon).sort()), Object.keys(mon).every(function (k) { return p1._tb.rows.g[k].n === mon[k]; }), typeof p1._tb.rows.s.total === 'number'].join('|'), 'true|true|true');
            var tot = Math.round(A.reduce(function (a, r) { return a + (typeof r.total === 'number' ? r.total : 0); }, 0) * 100) / 100, p4 = officeTblPage(t6, 'officeQuoteList', [], { n: 1, s: ['total'] });
            eq('B26-1f totals over the whole list, not the 1 row sent', [p4.rows.length, p4._tb.rows.s.total === tot].join('|'), '1|true');
            eq('B26-1g bad list name / a non-list / bad paths: refused or ignored', [E(function () { officeTblPage(t6, 'officeUserSave', [], {}); }), E(function () { officeTblPage(t6, 'officeTblPage', [], {}); }), E(function () { officeTblPage(t6, 'officeQuoteList', 'x', {}); }),
              J(Object.keys(officeTblPage(t6, 'officeQuoteList', [], { k: ['__proto__.x', 'rows'], n: 'all' })._tb))].join('|'), 'BADINPUT|list|BADINPUT|list|BADINPUT|list|["rows"]');
            var w0 = officeTblPage(t6, 'officeWsList', [], { k: ['rec.grn', 'rec.prod'], n: 1 });
            eq('B26-1h nested arrays (workshop records) cut too; the other lists of the answer untouched', [Array.isArray(w0.rec.grn) && w0.rec.grn.length <= 1, '_tb' in w0 && 'rec.grn' in w0._tb && 'rec.prod' in w0._tb, J(w0.items) === J(officeWsList(t6).items)].join('|'), 'true|true|true');
            // B26-2 rights: the list's own gate and money rule
            eq('B26-2a a login without Sales: the inner list refuses (NOACCESS); no session: NOSESSION', [E(function () { officeTblPage(t6y, 'officeQuoteList', [], {}); }), E(function () { officeTblPage('nope', 'officeQuoteList', [], {}); })].join('|'), 'NOACCESS|NOSESSION');
            // B26-3 list PDF (pure black, in Drive)
            B26_DRV_ = { pdf: function (d, path, name, html) { got.push(['pdf', path.join('>'), name, html]); return 'https://drive.google.com/file/d/B26PDF/view'; },
              sheet: function (d, path, name, aoa, fmt) { got.push(['sheet', path.join('>'), name, aoa, fmt]); return 'https://docs.google.com/spreadsheets/d/B26SH/edit'; } };
            var r3 = officeTblPdf(t6, { t: 'Quotes', sub: 'All', cols: ['Quote', 'Customer', 'Total (Tk)'], num: [2], rows: [{ g: 'Draft · 2' }, ['CAE/Q/1', '<b>X & Co</b>', 1500.5], ['CAE/Q/2', 'Y', 10]] }), h3 = (got[0] || [])[3] || '';
            eq('B26-3a PDF in Drive › PDF › Lists › year, named with the title + date / time (harness clock: ISO), link back', [r3.url, (got[0] || [])[1], /^Quotes 2026-11-\d\d[ T].*\.pdf$/.test(r3.file), r3.path].join('|'), 'https://drive.google.com/file/d/B26PDF/view|PDF>Lists>2026|true|PDF › Lists › 2026');
            eq('B26-3b pure black (no colour), text escaped, numbers right-aligned + formatted, group line, row count, who printed', [!/#(?!000\b)[0-9a-f]{3,6}\b|rgb|color:(?!#000)/i.test(h3), /&lt;b&gt;X &amp; Co&lt;\/b&gt;/.test(h3), /class="n">1,500\.5</.test(h3), /<tr class="g"><td colspan="3">Draft · 2/.test(h3), /2 rows/.test(h3), /b26d/.test(h3)].join('|'), 'true|true|true|true|true|true');
            eq('B26-3c no columns refused; a title with slashes is a file name', [E(function () { officeTblPdf(t6, { t: 'x', cols: [], rows: [] }); }), officeTblPdf(t6, { t: 'A/B: C', cols: ['a'], rows: [] }).file.indexOf('A B  C') === 0, E(function () { officeTblPdf('nope', { cols: ['a'] }); })].join('|'), 'BADINPUT|cols|true|NOSESSION');
            // B26-4 export
            got = []; var r4 = officeTblExport(t6, { t: 'Stock', cols: ['Code', 'Qty'], num: [1], rows: [{ g: 'Tubes' }, ['=HYPERLINK("x")', 4], ['-5 note', -5]], fmt: 'xlsx' }), a4 = (got[0] || [])[3] || [];
            eq('B26-4a export in Drive › Exports › Lists › year as Excel; header row, group line in col A; a formula-like text is kept as text, numbers stay numbers',
              [r4.path, (got[0] || [])[4], /\.xlsx$/.test(r4.file), J(a4[0]), J(a4[1]), a4[2][0], a4[2][1], a4[3][0], a4[3][1]].join('|'), 'Exports › Lists › 2026|xlsx|true|["Code","Qty"]|["Tubes",""]|\'=HYPERLINK("x")|4|\'-5 note|-5');
            got = []; officeTblExport(t6, { t: 'Stock', cols: ['Code'], rows: [['a']] });
            eq('B26-4b default = Google Sheet', (got[0] || [])[4], 'sheet');
            // B26-5 wiring
            eq('B26-5a on the web API (gate first, O73) and through the results cache (read-only)', [['officeTblPage', 'officeTblPdf', 'officeTblExport'].every(function (k) { return OFFICE_WEB_API_.indexOf(k) >= 0; }), B24_RC_.indexOf('officeTblPage') >= 0, B24_RC_.indexOf('officeTblPdf') < 0].join('|'), 'true|true|true');
            eq('B26-5b every list the tables page is a read-only list of the results cache', B26_TBL_.every(function (k) { return B24_RC_.indexOf(k) >= 0; }), true);
            var b5 = officeB24(t6, 'officeTblPage', ['officeQuoteList', [], { n: 2 }], '');
            eq('B26-5c officeB24 runs it (same answer as the direct call; harness: cache off)', ['r' in b5, J(b5.r) === J(officeTblPage(t6, 'officeQuoteList', [], { n: 2 }))].join('|'), 'true|true');
          } finally { B26_DRV_ = keepDrv; }
        })();
