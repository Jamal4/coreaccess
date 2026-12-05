        // ---- B30 (5 Dec, harness only): shared size list Lists.SizeMM ("<n> mm") for Items.Size, generic names for the length items, unused rows of the table deleted
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var J = JSON.stringify, em = 'b30y@t.com', rc = function () { e5.cdel('OQEW:' + em); }, tY = add(em, { YW: 2 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var ED = function (c, o) { var g = officeStockItem(tY, c); return Object.assign({ code: c, ev: g.ev, name: g.name, cat: g.cat, size: g.size, unit: g.unit, kg: g.kg == null ? '' : g.kg, reorder: g.reorder || '', status: g.status, tracked: g.tracked ? 'Yes' : 'No', isSet: g.isSet ? 'Yes' : 'No', forHire: g.forHire ? 'Yes' : 'No', forSale: g.forSale ? 'Yes' : 'No' }, o || {}); };
          var S = function (c, o) { rc(); return officeItemSave(tY, ED(c, o)); }, IT = function (c) { return find(db.rows('Items'), 'ItemCode', c); };
          var tabs = ['QuoteLines', 'ChallanLines', 'StockMoves', 'POLines', 'KitParts', 'Damage'].filter(function (t) { return db.hasTab(t); });
          var snapL = function () { return J(tabs.map(function (t) { return db.rows(t); })); };
          var snapD = function () { return J(['Quotes', 'Challans'].filter(function (t) { return db.hasTab(t); }).map(function (t) { return db.rows(t).filter(function (r) { return !oStOpen_(r); }); })); };
          var HI = db.headers('Items'), row0 = function (r) { var o = {}; HI.forEach(function (k) { o[k] = r[k]; }); return o; }, orig = {}, ledNew = !IT('RL-LED-900'); OB30_REN_.forEach(function (e) { var r = IT(e[0]); if (r) orig[e[0]] = row0(r); }); // CR: the fixture rows as they were, before any setup
          if (!IT('RL-LED-900')) db.insert('Items', { ItemCode: 'RL-LED-900', Name: 'Ringlock ledger 900 mm', Category: 'Ringlock', Size: '900 mm', Unit: 'pc', StockTracked: 'Yes', Status: 'Active' }); else db.update('Items', IT('RL-LED-900'), { Name: 'Ringlock ledger 900 mm', Size: '900 mm' });
          var mine = []; ['TC-TUBE-4.5', 'TC-TUBE-5'].forEach(function (c) { if (!IT(c)) { db.insert('Items', { ItemCode: c, Name: 'MS tube ' + c, Category: 'Tube & coupler', Size: '9.9 m', Unit: 'pc', StockTracked: 'Yes', Status: 'Active' }); mine.push(c); } });
          db.insert('Items', { ItemCode: 'B30-LEG', Name: 'B30 legacy part', Category: IT('RL-STD-20').Category, Size: 'CT8', Unit: 'pc', StockTracked: 'Yes', IsSet: '', ForHire: 'Yes', ForSale: 'No', Status: 'Active' });
          var keep = {}; OB30_REN_.forEach(function (e) { var r = IT(e[0]); if (r) keep[e[0]] = { Name: r.Name, Size: r.Size }; });
          // B30-1 before the upgrade: no list -> free text as before; the screens send no sizes
          var a1 = [E(function () { S('B30-LEG', { size: '0.6 m' }); }), IT('B30-LEG').Size, J(officeStockList(tY).sizes), J(officeStockItem(tY, 'B30-LEG').lists.sizes)];
          db.update('Items', IT('B30-LEG'), { Size: 'CT8' });
          EQ('B30-1 before the upgrade: Size stays free text, no size list sent', a1.join('|'), 'ok|0.6 m|[]|[]');
          // B30-2 the upgrade: list made once, table renamed (codes kept), lines + sent / locked documents unchanged, repeat = no change
          var QT = IT('TC-TUBE-4.5'), qp = function (no) { return 'https://drive.google.com/file/d/B30PDF' + no.slice(-2) + '/view'; }; db.update('Items', QT, { Size: '9.9 m' }); // CR: the upgrade changes its Size (a field the quote prints)
          db.insert('Quotes', [{ QuoteNo: 'B30-QS', Rev: 0, QuoteType: 'Rental', CustID: 'CUST-0001', Status: 'Sent', PDF: qp('B30-QS') }, { QuoteNo: 'B30-QD', Rev: 0, QuoteType: 'Rental', CustID: 'CUST-0001', Status: 'Draft', PDF: qp('B30-QD') }]);
          db.insert('QuoteLines', [{ QuoteNo: 'B30-QS', ItemCode: 'TC-TUBE-4.5', Qty: 1 }, { QuoteNo: 'B30-QD', ItemCode: 'TC-TUBE-4.5', Qty: 1 }]); e5.del('OQP:B30-QS'); e5.del('OQP:B30-QD');
          var L0 = snapL(), D0 = snapD(), u1 = oB30Up_(e5, db); db.update('Items', IT('RL-STD-30') || IT('RL-STD-20'), { Name: 'B30 hand edit' }); var u2 = oB30Up_(e5, db), hand = (IT('RL-STD-30') || IT('RL-STD-20')).Name, Ls = oB30Ls_(db); db.update('Items', IT('RL-STD-30') || IT('RL-STD-20'), { Name: 'Ringlock standard' });
          var have = OB30_REN_.filter(function (e) { return !!keep[e[0]]; }), okR = have.every(function (e) { var r = IT(e[0]); return r.Name === e[1] && r.Size === e[2] + ' mm'; });
          EQ('B30-2 upgrade: 20 sizes in mm order, the table renamed (every row present), item lines / moves and sent documents untouched, a size already in mm is still renamed, a 2nd run changes nothing (a hand edit after the 1st run is kept)',
            [u1.sizes, Ls.length, Ls[0], Ls[19], Ls.join(',') === OB30_SIZES_.map(function (n) { return n + ' mm'; }).join(','), u1.renamed.length === have.length, okR, IT('RL-STD-20').Name + ' / ' + IT('RL-STD-20').Size,
              snapL() === L0, snapD() === D0, typeof u1.old === 'number', u2.sizes + '/' + u2.renamed.length + '/' + u2.col, IT('B30-LEG').Size, IT('RL-LED-900').Name + ' / ' + IT('RL-LED-900').Size, hand, db.rows('Log').some(function (l) { return l.Action === 'Upgrade B30' && l.Ref === 'RL-STD-20'; })].join('|'),
            '20|20|500 mm|6000 mm|true|true|true|Ringlock standard / 2000 mm|true|true|true|0/0/false|CT8|Ringlock ledger / 900 mm|B30 hand edit|true');
          EQ('B30-2b upgrade: a Sent quote (no job) keeps its PDF as it is (no old-PDF mark); a Draft quote on the same item is marked old', [J(e5.get('OQP:B30-QS')), J(e5.get('OQP:B30-QD')), find(db.rows('Quotes'), 'QuoteNo', 'B30-QS').PDF === qp('B30-QS')].join('|'), 'null|{"v":0,"f":"B30PDFQD"}|true');
          uiDelRows_(db, 'QuoteLines', db.rows('QuoteLines').filter(function (l) { return /^B30-Q[SD]$/.test(String(l.QuoteNo)); })); uiDelRows_(db, 'Quotes', db.rows('Quotes').filter(function (q) { return /^B30-Q[SD]$/.test(String(q.QuoteNo)); })); e5.del('OQP:B30-QS'); e5.del('OQP:B30-QD');
          // B30-3 item save with the list: listed / blank ok, off-list refused, the item's own old size kept, a new whole-mm size joins the list in order
          var r3 = [E(function () { S('RL-STD-20', { size: '2500 mm' }); }), IT('RL-STD-20').Size, E(function () { S('RL-STD-20', { size: '2345 mm' }); }), E(function () { S('RL-STD-20', { size: '2.0 m' }); }),
            E(function () { S('B30-LEG', { name: 'B30 legacy part 2' }); }), IT('B30-LEG').Size + '/' + IT('B30-LEG').Name, E(function () { S('B30-LEG', { size: 'CT9' }); }), E(function () { S('B30-LEG', { size: '' }); }), IT('B30-LEG').Size];
          ['0 mm', '20001 mm', '3 m', '02345 mm', ' 2345 mm', 2345].forEach(function (v) { r3.push(E(function () { S('RL-STD-20', { size: v, sizeNew: true }); })); });
          r3.push(E(function () { S('RL-STD-20', { size: '2345 mm', sizeNew: true }); }), IT('RL-STD-20').Size, oB30Ls_(db).indexOf('2345 mm'), oB30Ls_(db).length, E(function () { S('RL-STD-20', { size: '2000 mm', sizeNew: true }); }), oB30Ls_(db).length);
          r3.push(officeStockList(tY).sizes[11], officeStockItem(tY, 'RL-STD-20').lists.sizes.length);
          EQ('B30-3 item save: listed ok, off-list / bad new sizes refused, legacy value kept on edit, blank ok, a new size added once in number order, screens get the list',
            r3.join('|'), 'ok|2500 mm|BADINPUT|size|BADINPUT|size|ok|CT8/B30 legacy part 2|BADINPUT|size|ok||BADINPUT|size|BADINPUT|size|BADINPUT|size|BADINPUT|size|BADINPUT|size|BADINPUT|size|ok|2345 mm|11|21|ok|21|2345 mm|21');
          // B30-4 unused rows of the table: only table codes, only rows nothing refers to; each delete logged with the full row
          var u5 = IT('TC-TUBE-5'); db.insert('StockMoves', { MoveID: 'B30-MV1', ItemCode: 'TC-TUBE-5', Qty: 1, FromLoc: '', ToLoc: 'LOC-YARD', RefType: 'Opening', RefNo: 'B30' });
          var un = oB30Unused_(db), dl = oB30Delete_(db, ['TC-TUBE-4.5', 'TC-TUBE-5', 'B30-LEG', 'RL-STD-20', 'NOPE']);
          var lg = db.rows('Log').filter(function (l) { return l.Action === 'Upgrade B30 delete' && l.Ref === 'TC-TUBE-4.5'; })[0];
          EQ('B30-4 unused: a used row (stock move) and codes off the table are never deleted; the unused one goes, logged in full; the list is of table codes only',
            [un.indexOf('TC-TUBE-4.5') >= 0, un.indexOf('TC-TUBE-5') < 0, un.indexOf('B30-LEG') < 0, un.every(function (c) { return OB30_REN_.some(function (e) { return e[0] === c; }); }), J(dl), !!IT('TC-TUBE-4.5'), !!IT('TC-TUBE-5'), !!u5,
              !!lg && JSON.parse(lg.Details).Name === 'MS tube OD 48.3 × 2.65 mm', J(oB30Delete_(db, 'x'))].join('|'), 'true|true|true|true|["TC-TUBE-4.5"]|false|true|true|true|[]');
          // clean-up: the fixture as it was (other blocks see no size list)
          uiDelRows_(db, 'StockMoves', db.rows('StockMoves').filter(function (m) { return m.MoveID === 'B30-MV1'; }));
          uiDelRows_(db, 'Items', db.rows('Items').filter(function (r) { return r.ItemCode === 'B30-LEG' || mine.indexOf(String(r.ItemCode)) >= 0 || (ledNew && r.ItemCode === 'RL-LED-900'); }));
          Object.keys(orig).forEach(function (c) { var r = IT(c); if (r) db.update('Items', r, orig[c]); else db.insert('Items', orig[c]); }); // CR: the original rows back in full
          db.rows('Lists').forEach(function (r) { if (!blank(r.SizeMM)) db.update('Lists', r, { SizeMM: '' }); });
          EQ('B30-5 clean-up: no size list left, the table rows as they were before the block', [J(oB30Ls_(db)), OB30_REN_.every(function (x) { var r = IT(x[0]); return orig[x[0]] ? !!r && J(row0(r)) === J(orig[x[0]]) : !r; })].join('|'), '[]|true');
        } catch (e) { eq('B30 block threw after ' + LAST, String(e && e.stack || e), ''); } })();
