        // ---- B34 (9 Dec, harness only): cross-checks after every correction + the audit-trail call.
        // B34-1 stock = sum of moves, GRN net after qty up then down; B34-2 bill owed = total - allocations (overpaid kept), payment applied <= amount, no orphan allocations; B34-3 one Log line per correction with before -> after + reason, Rev +1, AfterSent; B34-4 officeAudit
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b34h@t.com', 'b34a@t.com', 'b34l@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); e5.cdel('OSG_N:' + e); }); };
          var tH = add(em[0], { AC: 3, SC: 2, PR: 3, YW: 3 }), tA = add(em[1], { AC: 2, SC: 2, PR: 2, YW: 2 }), tL = add(em[2], { AC: 1 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } }, N = 0, nn = function () { return 'bthirtyfour' + (100000000000 + (++N)); }, R2 = function (n) { return Math.round(n * 100) / 100; };
          var logL = function (a, ref) { return db.rows('Log').filter(function (r) { return r.Action === a && String(r.Ref) === ref; }).map(function (r) { return String(r.Details); }); };
          var T2 = function (f) { try { f(); } catch (e) { eq('B34 crash after ' + (LAST || 'start').slice(0, 6), String(e && e.stack || e).replace(/\n\s+at /g, ' < ').slice(0, 600), 'no crash'); } };
          db.insert('Locations', [{ LocID: 'LOC-B34', Name: 'B34 yard', Type: 'Yard', Status: 'Active' }]); db.insert('Suppliers', [{ SupID: 'SUP-0341', Name: 'B34 Pipe Ltd', Status: 'Active' }]);
          db.insert('Items', [{ ItemCode: 'RM-B34', Name: 'B34 plate', Unit: 'kg', StockTracked: 'Yes', Status: 'Active' }]);
          // the cross-checks, reusable
          var stockSum = function (item, loc) { var s = 0; db.rows('StockMoves').forEach(function (v) { if (String(v.ItemCode) !== item || !blank(v.Owner)) return; var q = num(v.Qty) || 0; if (String(v.ToLoc) === loc) s += q; if (String(v.FromLoc) === loc) s -= q; }); return R2(s); };
          var stockAt = function (item, loc) { return R2(((oStQty_(db)[item] || {})[loc]) || 0); };
          var grnNet = function (g) { var s = 0; db.rows('StockMoves').forEach(function (v) { if (/^GRN/.test(String(v.RefType)) && String(v.RefNo) === g && String(v.ItemCode) === 'RM-B34') { var q = num(v.Qty) || 0; if (String(v.ToLoc) === 'LOC-B34') s += q; if (String(v.FromLoc) === 'LOC-B34') s -= q; } }); return R2(s); };
          var rev = function (tab, k, id) { return num(find(db.rows(tab), k, id).Rev) || 0; };
          // B34-1 stock-in: qty up then down; stock on hand = sum of the moves; GRN net = the stock-in qty
          T2(function () {
            rc(); var g = officeStockIn(tH, { for: 'Own stock', nonce: nn(), date: '2026-11-18', item: 'RM-B34', qty: 100, unit: 'kg', loc: 'LOC-B34', cost: 50, ref: 'B34-IN' }).no;
            var G = function () { return find(db.rows('StockIns'), 'GRNNo', g); }, GC = function (d, why) { rc(); return officeStockInCorrect(tH, g, oB33GrnEv_(G()), d, why); };
            EQ('B34-1a before any correction: stock on hand = sum of moves = GRN net = 100', [stockAt('RM-B34', 'LOC-B34'), stockSum('RM-B34', 'LOC-B34'), grnNet(g)].join('|'), '100|100|100');
            GC({ qty: 120 }, 'weighbridge slip says 120'); EQ('B34-1b qty up to 120: all three agree', [stockAt('RM-B34', 'LOC-B34'), stockSum('RM-B34', 'LOC-B34'), grnNet(g), num(G().Qty)].join('|'), '120|120|120|120');
            GC({ qty: 90 }, 'second weighing says 90'); EQ('B34-1c qty down to 90: all three agree', [stockAt('RM-B34', 'LOC-B34'), stockSum('RM-B34', 'LOC-B34'), grnNet(g), num(G().Qty)].join('|'), '90|90|90|90');
            var L = logL('Correct stock-in', g);
            EQ('B34-1d one Log line per correction (2), each before -> after + its reason; Rev 2', [L.length, /Qty: 100 → 120/.test(L[0] || ''), /weighbridge slip says 120/.test(L[0] || ''), /Qty: 120 → 90/.test(L[1] || ''), /second weighing says 90/.test(L[1] || ''), rev('StockIns', 'GRNNo', g)].join('|'), '2|true|true|true|true|2');
          });
          // B34-2 bill + payment: owed = total - set against; overpaid kept; payment applied <= amount; no allocation without a bill
          T2(function () {
            rc(); var b = officeBillSave(tA, { nonce: nn(), sup: 'SUP-0341', inv: 'INV-B34-1', date: '2026-11-18', amt: 1000, vat: 0 }).id;
            rc(); var pv = officePaySave(tA, { nonce: nn(), mode: 'bills', sup: 'SUP-0341', date: '2026-11-19', method: 'Cash', amt: 600, alloc: [{ no: b, amt: 600 }] }).id;
            var Bi = function () { return find(db.rows('Bills'), 'BillID', b); }, Pi = function () { return find(db.rows('Payments'), 'PayID', pv); };
            var BC = function (d, why) { rc(); return officeBillCorrect(tH, b, oAcBillEv_(Bi()), d, why); }, PC = function (d, why) { rc(); return officePvCorrect(tH, pv, oB33PvEv_(Pi()), d, why); };
            var owed = function () { return R2(num(Bi().Amount) + num(Bi().VAT) - allocSum_(db, 'Bill', b)); };
            var applied = function () { return db.rows('Allocations').filter(function (a) { return String(a.PayID) === pv; }).reduce(function (t, a) { return t + (num(a.Amount) || 0); }, 0); };
            var orphans = function () { var ids = {}; db.rows('Bills').forEach(function (x) { ids[String(x.BillID)] = 1; }); return db.rows('Allocations').filter(function (a) { return String(a.DocType) === 'Bill' && !ids[String(a.DocNo)]; }).length; };
            EQ('B34-2a before: owed 400, applied 600 <= 600, no orphan allocations', [owed(), R2(applied()) <= num(Pi().Amount), orphans()].join('|'), '400|true|0');
            BC({ amt: 500 }, 'vendor invoice says 500'); EQ('B34-2b bill cut below paid: owed -100 (overpaid), status Paid, payment untouched, still 600 applied', [owed(), String(Bi().Status), num(Pi().Amount), R2(allocSum_(db, 'Bill', b))].join('|'), '-100|Paid|600|600');
            EQ('B34-2c payment cut below what is set against bills is refused (PVALLOC) and nothing moves', [E(function () { PC({ amt: 300 }, 'paid less'); }), num(Pi().Amount), R2(allocSum_(db, 'Bill', b)), rev('Payments', 'PayID', pv)].join('|'), 'PVALLOC|600|600|600|0');
            BC({ amt: 2000 }, 'raised again'); EQ('B34-2d bill raised again: owed 1400, Part paid', [owed(), String(Bi().Status)].join('|'), '1400|Part paid');
            PC({ notes: 'cash note' }, 'note added'); EQ('B34-2e a note-only payment correction: Rev 1, amount + allocation unchanged, no orphan', [rev('Payments', 'PayID', pv), num(Pi().Amount), R2(allocSum_(db, 'Bill', b)), orphans()].join('|'), '1|600|600|0');
            var bl = logL('Correct bill', b), pl = logL('Correct payment', pv);
            EQ('B34-2f Log: one line per correction, before -> after + reason (bill 2, payment 1); bill Rev 2', [bl.length, /Amount: 1000 → 500/.test(bl[0] || ''), /vendor invoice says 500/.test(bl[0] || ''), /Amount: 500 → 2000/.test(bl[1] || ''), pl.length, /note added/.test(pl[0] || ''), rev('Bills', 'BillID', b)].join('|'), '2|true|true|true|1|true|2');
            EQ('B34-2g the refused correction left no Log line', logL('Correct payment', pv).length, 1);
          });
          // B34-3 audit trail call
          T2(function () {
            var any = db.rows('Bills').filter(function (x) { return /INV-B34-1/.test(String(x.SupplierInvNo)); })[0], id = String(any.BillID);
            rc(); var a = officeAudit(tH, id);
            EQ('B34-3a audit of a corrected bill: the 2 correction lines + the line(s) naming it, oldest first; changes split before -> after; reason parsed', [a.ref === id, a.n >= 2, a.rows.filter(function (r) { return r.act === 'Correct bill'; }).length, a.rows.filter(function (r) { return r.act === 'Correct bill'; })[0].ch[0].k, a.rows.filter(function (r) { return r.act === 'Correct bill'; })[0].ch[0].a, a.rows.filter(function (r) { return r.act === 'Correct bill'; })[0].ch[0].b, a.rows.filter(function (r) { return r.act === 'Correct bill'; })[0].why].join('|'), 'true|true|2|Amount|1000|500|vendor invoice says 500');
            EQ('B34-3b a stock-in audit shows its two corrections with the reasons', (function () { rc(); var g = db.rows('StockIns').filter(function (x) { return String(x.Ref) === 'B34-IN'; })[0]; var r = officeAudit(tH, String(g.GRNNo)).rows.filter(function (x) { return x.act === 'Correct stock-in'; }); return [r.length, r[0].why, r[1].why].join('|'); })(), '2|weighbridge slip says 120|second weighing says 90');
            EQ('B34-3c a number with no Log line: n 0, no rows', (function () { rc(); var r = officeAudit(tH, 'CAE/ZZ/2026/9999'); return r.n + '|' + r.rows.length; })(), '0|0');
            EQ('B34-3d bad number refused; AC level 1 (no money level) refused; no token NOSESSION', [E(function () { rc(); officeAudit(tH, 'a'); }), E(function () { rc(); officeAudit(tH, "x'; drop"); }), E(function () { rc(); officeAudit(tL, 'BILL-00001'); }), E(function () { officeAudit('', 'BILL-00001'); })].join(','), 'BADINPUT|document no.,BADINPUT|document no.,NOACCESS,NOSESSION');
            EQ('B34-3e officeAudit is on the web list and starts with officeGate_ (read only: no insert / update in it)', [OFFICE_WEB_API_.indexOf('officeAudit') >= 0, /officeGate_\(token/.test(String((OFFICE_G_.officeAudit && OFFICE_G_.officeAudit.officeRaw_) || OFFICE_G_.officeAudit)), !/db\.(insert|update|del)/.test(String((OFFICE_G_.officeAudit && OFFICE_G_.officeAudit.officeRaw_) || OFFICE_G_.officeAudit))].join('|'), 'true|true|true');
          });
        } catch (e) { eq('B34 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
