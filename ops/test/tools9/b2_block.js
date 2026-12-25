        // ---- Batch 2 (29 Nov, harness only): B2-1 quote PDF photo per line, B2-2 officeItemThumbs, B2-3 quote screens carry the photo flag, B2-4 item code by class
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }, kd = OSG_DRV_; try {
          var em = ['b2y@t.com', 'b2v@t.com', 'b2s@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tY = add(em[0], { YW: 2 }), tV = add(em[1], { SC: 1 }), tS = add(em[2], { SC: 2 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var hits = 0, files = { B2PICa: { b: [137, 80, 78, 71, 1, 2, 3], m: 'image/png' }, B2PICbig: { b: [255, 216, 255], m: 'image/jpeg', size: 900000 } };
          var thumbOn = false, TB = { getBytes: function () { return [137, 80, 78, 71, 9]; }, getContentType: function () { return 'image/png'; } };
          OSG_DRV_ = { file: function (id) { return files[id] || null; }, info: function (id) { hits++; var f = files[id]; return f ? { size: f.size || f.b.length, mime: f.m, name: id } : null; },
            blob: function (id) { return files[id] ? { id: id } : null; }, b64: function (id) { var f = files[id]; return f ? Utilities.base64Encode(f.b) : null; },
            thumb: function (id) { return thumbOn && files[id] ? TB : null; }, add: function () { throw new Error('not here'); }, bin: function () { return true; }, decodes: function () { return true; } };
          db.ensureColumn('Items', 'PicID');
          var it = function (c, pic) { return { ItemCode: c, Name: 'B2 ' + c, Category: 'Ringlock', Size: '2 m', Unit: 'pc', WeightKg: 5, StockTracked: 'Yes', IsSet: 'No', ForHire: 'Yes', ForSale: 'Yes', Status: 'Active', PicID: pic || '' }; };
          db.insert('Items', [it('B2-PA', 'B2PICa'), it('B2-PB'), it('B2-PC', 'B2PICbig')]);
          var QN = { Rental: 'CAE/Q/2026/871', Sale: 'CAE/Q/2026/872', Project: 'CAE/Q/2026/873' };
          Object.keys(QN).forEach(function (ty) { var no = QN[ty];
            db.insert('Quotes', [{ QuoteNo: no, Rev: 0, QuoteType: ty, CustID: 'CUST-0001', Status: 'Draft', QuoteDate: new Date(2026, 10, 20), VATPct: 0.15 }]);
            db.insert('QuoteLines', [['B2-PA', 1], ['B2-PB', 2], ['', 3], ['B2-PA', 4]].map(function (x) { return { LineID: 'QL-B2-' + no.slice(-3) + x[1], QuoteNo: no, LineNo: x[1], ItemCode: x[0], Description: 'Line ' + x[1], Unit: 'pc', Qty: 2, Months: ty === 'Sale' ? '' : 1, Rate: 10, Optional: 'No', Selected: 'Yes' }; })); });
          // B2-1 every quote type: the price grid carries a photo per line (its item's PicID, '' none) in the Description column; no separate picture gallery; columns unchanged
          (function () { var res = Object.keys(QN).map(function (ty) { var b = PDF_SPECS.Quote(db, QN[ty]).blocks, g = b.filter(function (x) { return x.t === 'grid'; })[0];
              return [ty, (g.pics || []).join(','), g.picCol, g.cols[g.picCol].h, b.some(function (x) { return x.t === 'pics'; }) ? 'gallery' : 'no gallery', g.cols.length].join(':'); });
            var q0 = PDF_SPECS.Quote(db, 'CAE/Q/2026/001').blocks.filter(function (x) { return x.t === 'grid'; })[0];
            res.push((q0.pics || []).length ? 'pics on a quote without photos' : 'none');
            EQ('B2-1 quote PDF: photo per line (Rental / Sale / Project), Description column, no gallery, same columns', res.join('|'),
              'Rental:B2PICa,,,B2PICa:1:Description:no gallery:7|Sale:B2PICa,,,B2PICa:1:Description:no gallery:7|Project:B2PICa,,,B2PICa:1:Description:no gallery:7|none'); })();
          // B2-2 officeItemThumbs: a view login gets data URLs (Drive preview, else the small original), '' for none / too big / unknown, cached; refusals
          (function () { var res = [];
            var r1 = officeItemThumbs(tV, ['B2-PA', 'B2-PB', 'B2-PC', 'NOPE', 'B2-PA']); res.push(/^data:image\/png;base64,/.test(r1['B2-PA']), r1['B2-PB'], r1['B2-PC'], r1.NOPE, Object.keys(r1).length);
            var h0 = hits; officeItemThumbs(tV, ['B2-PA']); res.push(hits === h0 ? 'cached' : 'drive again');
            e5.cdel('OITH:B2PICbig'); thumbOn = true; var r2 = officeItemThumbs(tV, ['B2-PC']); res.push(r2['B2-PC'] === 'data:image/png;base64,' + Utilities.base64Encode([137, 80, 78, 71, 9]) ? 'preview' : r2['B2-PC']); thumbOn = false;
            var many = []; for (var i = 0; i < 61; i++) many.push('X' + i);
            res.push(E(function () { officeItemThumbs(tV, many); }), E(function () { officeItemThumbs(tV, 'B2-PA'); }), E(function () { officeItemThumbs(tY, ['B2-PA']); }), E(function () { officeItemThumbs('bad', ['B2-PA']); }).split('|')[0]);
            EQ('B2-2 officeItemThumbs: view login, preview / small original, none, cached, refusals', res.join('|'), 'true|||' + '|4|cached|preview|BADINPUT|codes|BADINPUT|codes|NOACCESS|' + E(function () { officeGate_('bad', null); }).split('|')[0]); })();
          // B2-3 the quote screens: the form's item list flags the items with a photo; the quote view's lines carry code + flag only for those
          (function () { rc(); var F = officeQuoteForm(tS, ''), fl = F.items.filter(function (i) { return /^B2-P/.test(i.code); }).map(function (i) { return i.code + '=' + (i.pic === true); });
            var V = officeQuoteGet(tV, QN.Rental), vl = V.lines.map(function (l) { return (l.code || '-') + '=' + (l.pic === true); });
            EQ('B2-3 quote form items + quote view lines carry the photo flag', fl.join(',') + '|' + vl.join(','), 'B2-PA=true,B2-PB=false,B2-PC=true|B2-PA=true,-=false,-=false,B2-PA=true'); })();
          // B2-4 item code by class: prefix + next free 4-digit no. (other codes of the prefix not counted); a retry with the nonce returns the same item; refusals; the stock list offers the classes with their next code
          (function () { var res = [];
            db.insert('Items', [it('RL-0007'), it('RL-STD-20'), it('rl-0009x')]);
            var L0 = officeStockList(tY), cat = L0.cats.indexOf('Ringlock') >= 0 ? 'Ringlock' : L0.cats[0], unit = L0.units.indexOf('pc') >= 0 ? 'pc' : L0.units[0];
            var cl = (L0.classes || []).filter(function (c) { return c[0] === 'RL'; })[0]; res.push(cl ? cl.join('/') : 'no classes', (L0.classes || []).map(function (c) { return c[0]; }).join(','));
            var D = function (o) { return Object.assign({ name: 'B2 new item', cat: cat, size: '', unit: unit, kg: '', reorder: '', status: 'Active', tracked: 'Yes', isSet: 'No', forHire: 'Yes', forSale: 'No' }, o); };
            var S = function (o) { rc(); return officeItemSave(tY, D(o)); }, n0 = db.rows('Items').length;
            var a = S({ cls: 'RL', nonce: 'b2nonce-0001' }); res.push(a.code, String(must(db, 'Items', 'ItemCode', a.code).Name));
            var b = S({ cls: 'RL', nonce: 'b2nonce-0001' }); res.push(b.code === a.code && b.again === true ? 'same item' : JSON.stringify(b), db.rows('Items').length - n0);
            res.push(S({ cls: 'RL', nonce: 'b2nonce-0002', name: 'B2 other item' }).code, S({ cls: 'CON', nonce: 'b2nonce-0003', name: 'B2 third item' }).code);
            res.push(E(function () { S({ cls: 'XX', nonce: 'b2nonce-0004' }); }), E(function () { S({ cls: 'RL', code: 'RL-0100', nonce: 'b2nonce-0005' }); }), E(function () { S({ cls: 'RL', nonce: 'x' }); }), E(function () { S({ cls: 'RL' }); }));
            res.push(S({ code: 'B2-TYPED', name: 'B2 typed item' }).code, (officeStockList(tY).classes.filter(function (c) { return c[0] === 'RL'; })[0] || [])[2]);
            EQ('B2-4 item code by class: next no., retry = same item, refusals, typed code still accepted by the server, classes listed', res.join('|'),
              'RL/Ringlock/RL-0008|RL,CL,TC,STL,ALU,BD,CON,RM,SCR,SV,OT|RL-0008|B2 new item|same item|1|RL-0009|CON-0001|BADINPUT|class|BADINPUT|class|BADINPUT|nonce|BADINPUT|nonce|B2-TYPED|RL-0010'); })();
        } catch (e) { eq('B2 crashed after ' + LAST.slice(0, 6), String(e && e.stack || e).slice(0, 400), 'no crash'); } finally { OSG_DRV_ = kd; } })();
