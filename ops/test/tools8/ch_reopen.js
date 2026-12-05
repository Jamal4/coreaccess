        // ---- Edit posted challan (5 Dec 2026, harness only): RO-1 ... RO-5
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var tP = add('roprs2@t.com', { PS: 2 }), tH = add('roprs3@t.com', { PS: 3 }), rc = function () { ['roprs2@t.com', 'roprs3@t.com'].forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var SV = function (t, c) { rc(); return officeChallanSave(t, c); }, G = function (t, no) { rc(); return officeChallanGet(t, no); };
          var PO = function (t, no) { rc(); return officeChallanPost(t, no, officeChallanGet(t, no).ev, 'V'); };
          var RO = function (t, no, why) { rc(); return officeChallanReopen(t, no, officeChallanGet(t, no).ev, why); };
          var row = function (no) { return find(db.rows('Challans'), 'ChallanNo', no); };
          var net = function () { var n = 0; db.rows('StockMoves').forEach(function (v) { if (String(v.ItemCode) !== 'CH-STD') return; if (String(v.ToLoc) === 'CH-YARD') n += num(v.Qty); if (String(v.FromLoc) === 'CH-YARD') n -= num(v.Qty); }); return n; };
          var cnt = function (no, t) { return db.rows('StockMoves').filter(function (v) { return v.RefNo === no && v.RefType === t; }).length; };
          var J = 'CAE/J/2026/801', Y = 'CH-YARD', D = '2026-11-20';
          postOpeningStock(db, [{ ItemCode: 'CH-STD', Qty: 5, LocID: Y }], new Date(2026, 10, 3));
          var n0 = net(), s = SV(tP, { kind: 'Delivery', job: J, from: Y, date: D, veh: 'V', lines: [{ it: 'CH-STD', q: 1 }] }); PO(tP, s.no);
          EQ('RO-1 posted: head can reopen, a level-2 user cannot; stock went out', [G(tH, s.no).canReopen, G(tP, s.no).canReopen, n0 - net()].join('|'), 'true|false|1');
          EQ('RO-2 level 2 is refused', (function () { try { RO(tP, s.no, 'x'); return 'no error'; } catch (e) { return String(e.message || e).split('|')[0].replace(/^.*?(NOACCESS).*$/, '$1'); } })(), 'NOACCESS');
          RO(tH, s.no, 'wrong qty');
          EQ('RO-3 reopened: Draft, same number, stock back, no moves tagged Challan, trail kept', [row(s.no).Status, net() - n0, cnt(s.no, 'Challan'), cnt(s.no, 'Challan-Amend'), G(tP, s.no).canEdit].join('|'), 'Draft|0|0|2|true');
          var g = G(tP, s.no); SV(tP, { no: s.no, ev: g.ev, kind: 'Delivery', job: J, from: Y, date: D, veh: 'V', lines: [{ it: 'CH-STD', q: 2 }] }); PO(tP, s.no);
          EQ('RO-4 edited + re-posted: Posted, 2 out, one live Challan move set', [row(s.no).Status, n0 - net(), cnt(s.no, 'Challan'), cnt(s.no, 'Challan-Amend')].join('|'), 'Posted|2|1|2');
          RO(tH, s.no, 'again');
          EQ('RO-5 a second reopen then cancel as a discard works, nothing left out', (function () { rc(); officeChallanCancel(tP, s.no, officeChallanGet(tP, s.no).ev, 'drop'); return [row(s.no).Status, net() - n0].join('|'); })(), 'Cancelled|0');
          EQ('RO-6 log: reopen never writes "Challan cancelled"; plain cancel does (cancelled|reopened|reopened for edit)', (function () { var n = function (a) { return db.rows('Log').filter(function (x) { return x.Ref === s.no && x.Action === a; }).length; }; return [n('Challan cancelled'), n('Challan reopened'), n('Challan reopened for edit')].join('|'); })(), '1|2|2');
        } catch (e) { eq('RO crashed after ' + LAST.slice(0, 6), String(e && e.stack || e).slice(0, 400), 'no crash'); } })();
