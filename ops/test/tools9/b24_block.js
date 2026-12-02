        // ---- Batch 24 (2 Dec, harness only): B24-1 tab read cache (W4c read), B24-2 versions + formula closure, B24-3 batch read cache, B24-4 results cache (officeB24), B24-5 page / API wiring
        (function () { var keepOn = B24_ON_, keepRc = B24_RC_.slice(), keepFetch = OW4D_FETCH_, J = JSON.stringify;
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var fresh = function () { B24_W_ = {}; B24_P_ = {}; B24_V_ = null; }; // = a new execution
          var mkB = function (id) {
            var n = 0, D = { Items: [['ItemCode', 'Name', 'Rate', 'At'], ['A1', 'Tube', 5, new Date(2026, 10, 2, 9, 30)], ['A2', 'Clamp', 0, '']], Lists: [['Unit'], ['nos']] };
            var rng = function (t, r, c, nr, nc) { return {
              getValues: function () { n++; var o = []; for (var i = 0; i < nr; i++) { var w = D[t][r - 1 + i] || [], x = []; for (var k = 0; k < nc; k++) x.push(w[c - 1 + k] === undefined ? '' : w[c - 1 + k]); o.push(x); } return o; },
              setValues: function (v) { n++; v.forEach(function (w, i) { var d = D[t][r - 1 + i] || (D[t][r - 1 + i] = []); w.forEach(function (x, k) { d[c - 1 + k] = x; }); }); },
              setValue: function (x) { n++; (D[t][r - 1] || (D[t][r - 1] = []))[c - 1] = x; } }; };
            var sh = function (t) { return { getLastRow: function () { return D[t].length; }, getLastColumn: function () { return D[t][0].length; }, appendRow: function (w) { n++; D[t].push(w.slice()); },
              getRange: function (r, c, nr, nc) { return rng(t, r, c, nr || 1, nc || 1); }, getDataRange: function () { return rng(t, 1, 1, D[t].length, D[t][0].length); } }; };
            return { D: D, n: function () { return n; }, ss: { getId: function () { return id; }, getSheetByName: function (t) { return D[t] ? sh(t) : null; } } };
          };
          var odb = function (F) { var d = new SheetDb(F.ss); d.ow4e_ = true; return d; }; // an office SheetDb (no W4d batch)
          try {
            B24_ON_ = true; fresh();
            // B24-1 W4c read through the cache
            var F = mkB('B24-SS-1'), r1 = J(odb(F).rows('Items')), n1 = F.n(), d2 = odb(F), r2 = d2.rows('Items'), n2 = F.n();
            eq('B24-1a a 2nd office SheetDb reads the unchanged tab from the cache (no sheet read; same rows; dates kept)', [n1 > 0, n2 === n1, J(r2) === r1, r2[0].At instanceof Date && r2[0].At.getTime() === new Date(2026, 10, 2, 9, 30).getTime()].join('|'), 'true|true|true|true');
            var plain = new SheetDb(F.ss); plain.rows('Items');
            eq('B24-1b a non-office SheetDb (sheet panel, triggers) always reads the sheet', F.n() > n2, true);
            odb(F).insert('Items', { ItemCode: 'A3', Name: 'Board', Rate: 7, At: '' }); var n3 = F.n();
            eq('B24-1c after a write in this execution: the tab is read from the sheet (never the cache)', [J(odb(F).rows('Items').map(function (r) { return r.ItemCode; })), F.n() > n3].join('|'), '["A1","A2","A3"]|true');
            fresh(); var n4 = F.n(), r4 = odb(F).rows('Items');
            eq('B24-1d next execution: the write bumped the version -> read again, new row seen', [r4.length, F.n() > n4].join('|'), '3|true');
            var n5 = F.n(); odb(F).rows('Items'); OLK_.s++; try { odb(F).rows('Items'); } finally { OLK_.s--; }
            eq('B24-1e cached again after the read; inside a script lock the sheet is read (saves never use the cache)', F.n() - n5, 1);
            B24_ON_ = false; var n6 = F.n(); odb(F).rows('Items'); B24_ON_ = true;
            eq('B24-1f B24 off = the sheet read as before', F.n() > n6, true);
            // B24-2 versions + closure
            fresh(); var V0 = J(['Payments', 'Invoices', 'Bills', 'Proformas', 'Items', 'Quotes'].map(b24Ver_)); b24Mark_('Allocations'); fresh();
            var V1 = ['Payments', 'Invoices', 'Bills', 'Proformas', 'Items', 'Quotes'].map(b24Ver_), V0a = JSON.parse(V0);
            eq('B24-2a a write to Allocations bumps it and the tabs whose formulas read it (Payments, Invoices, Bills, Proformas), not Items / Quotes',
              V1.map(function (v, i) { return v !== V0a[i]; }).join(','), 'true,true,true,true,false,false');
            eq('B24-2b closure: StockMoves -> POLines -> POs / Items -> Damage; AppStock (sheet formula)', b24Close_('StockMoves').sort().join(','), 'AppStock,Damage,Items,POLines,POs,StockMoves');
            fresh(); var vb = b24Ver_('Items'); b24Mark_('Items'); var vm = b24Ver_('Items'); b24Post_(); var vp = b24Ver_('Items');
            eq('B24-2c bumped when marked and again after the flush (a read in between never stays cached); nothing left to bump', [vb !== vm, vm !== vp, Object.keys(B24_P_).length].join('|'), 'true|true|0');
            fresh(); var ve = b24Ver_('Quotes'); menuB24Reset(); fresh();
            eq('B24-2d Speed cache: clear = new epoch for every tab', b24Ver_('Quotes') !== ve, true);
            fresh(); var vo = b24Ver_('Lists'); onEdit({ range: { getSheet: function () { return { getName: function () { return 'Lists'; } }; }, getRow: function () { return 1; }, getNumRows: function () { return 1; } }, source: null }); fresh();
            eq('B24-2e a hand edit in the sheet bumps its tab (onEdit)', b24Ver_('Lists') !== vo, true);
            // B24-3 the W4d batch through the cache
            fresh(); var nf = 0, G = mkB('B24-SS-3');
            OW4D_FETCH_ = function (id, tabs) { nf += tabs.length; var vr = function (t) { return { range: "'" + t + "'!A1:Z9", values: G.D[t].map(function (r) { return r.map(function (c) { return c instanceof Date ? 'x' : c; }); }) }; };
              return { tz: Session.getScriptTimeZone(), a: tabs.map(vr), b: tabs.map(vr) }; };
            var b1 = oW4dRead_(odb(G), ['Items', 'Lists']), f1 = nf, b2 = oW4dRead_(odb(G), ['Items', 'Lists']), f2 = nf;
            b24Mark_('Lists'); var b3 = oW4dRead_(odb(G), ['Items', 'Lists']), f3 = nf; fresh(); var b4 = oW4dRead_(odb(G), ['Items', 'Lists']), f4 = nf;
            eq('B24-3 batch: 2nd read from the cache (no fetch, same values); a tab written this execution fetched; next execution only the changed tab fetched',
              [f1, f2 - f1, J(b2) === J(b1), f3 - f2, f4 - f3, J(b4) === J(b1)].join('|'), '2|0|true|1|1|true');
            OW4D_FETCH_ = keepFetch;
            // B24-4 results cache
            fresh(); var H = mkB('B24-SS-4'), runs = 0, wr = 0;
            OFFICE_G_.zzB24List = function (token, x) { officeGate_(token, null); runs++; var d = odb(H); if (wr) d.insert('Lists', { Unit: 'set' }); return { x: x || '', n: d.rows('Items').length, u: d.rows('Lists').length }; };
            B24_RC_.push('zzB24List');
            var em = ['b24d@t.com', 'b24s@t.com'], tD = add(em[0], oDir_()), tS = add(em[1], { SC: 1 });
            var q1 = officeB24(tD, 'zzB24List', ['a'], ''), q2 = officeB24(tD, 'zzB24List', ['a'], ''), q3 = officeB24(tD, 'zzB24List', ['a'], q1.h);
            eq('B24-4a stored: the 2nd call does not run the list; same result; the page\'s hash = {same}', [runs, J(q2.r) === J(q1.r), J(q1.r), q3.same, q3.h === q1.h, 'r' in q3].join('|'), '1|true|{"x":"a","n":2,"u":1}|1|true|false');
            officeB24(tD, 'zzB24List', ['b'], ''); officeB24(tS, 'zzB24List', ['a'], '');
            eq('B24-4b other arguments / another login = their own result', runs, 3);
            fresh(); b24Mark_('Items'); fresh(); var q4 = officeB24(tD, 'zzB24List', ['a'], q1.h);
            eq('B24-4c a tab it read changed -> run again (same data = same hash, {same})', [runs, q4.same].join('|'), '4|1');
            fresh(); b24Mark_('Quotes'); fresh(); officeB24(tD, 'zzB24List', ['a'], '');
            eq('B24-4d a tab it did not read changed -> still stored', runs, 4);
            fresh(); wr = 1; b24Mark_('Items'); fresh(); officeB24(tD, 'zzB24List', ['a'], ''); fresh(); wr = 0; officeB24(tD, 'zzB24List', ['a'], '');
            eq('B24-4e a call that wrote is not stored (the next one runs)', runs, 6);
            eq('B24-4f refused: not on the list, a bad session; B24 off = the plain call', [E(function () { officeB24(tD, 'officeQuoteSave', [], ''); }), E(function () { officeB24('x', 'zzB24List', [], ''); }),
              (B24_ON_ = false, J(officeB24(tD, 'zzB24List', ['a'], '').r)), runs].join('|'), 'BADINPUT|NOSESSION|{"x":"a","n":2,"u":2}|7');
            B24_ON_ = true;
            // B24-5 wiring
            var hb = typeof __html === 'string' ? __html : '', pl = (hb.match(/var B24L=\{([^}]*)\}/) || [])[1] || '';
            var pg = pl.split(',').map(function (x) { return x.split(':')[0].trim(); }).filter(String).sort().join(',');
            eq('B24-5 officeB24 on the web API; the page routes exactly the server list (all read-only lists on the API)', [OFFICE_WEB_API_.indexOf('officeB24') >= 0, pg === keepRc.slice().sort().join(','),
              keepRc.every(function (k) { return OFFICE_WEB_API_.indexOf(k) >= 0; })].join('|'), 'true|true|true');
          } catch (e) { eq('B24 crash', String(e && e.stack || e).slice(0, 300), 'no crash'); }
          finally { B24_ON_ = keepOn; B24_RC_ = keepRc; OW4D_FETCH_ = keepFetch; delete OFFICE_G_.zzB24List; fresh(); }
        })();
