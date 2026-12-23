        // ---- Batch 10 (29 Nov, harness only): B10-1 setup + access, B10-2 PO save / retry / edit, B10-3 send + email, B10-4 receive (part, retry, over, no stock lines),
        //      B10-5 cancel / close, B10-6 RFQ save + prices + award -> POs, B10-7 RFQ PDF + register + email, B10-8 supplier bill from a PO
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b10p@t.com', 'b10h@t.com', 'b10y@t.com', 'b10v@t.com', 'b10s@t.com', 'b10y1@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tP = add(em[0], { PR: 2 }), tH = add(em[1], { PR: 3 }), tY = add(em[2], { YW: 2 }), tV = add(em[3], { AC: 1 }), tS = add(em[4], { SC: 2 }), tY1 = add(em[5], { YW: 1 }), N = 0, nn = function () { return 'btennonce' + (100000000000 + (++N)); };
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var at = function (c, l) { return Math.round(((oStQty_(db)[c] || {})[l] || 0) * 1000) / 1000; }, PO = function (no) { return find(db.rows('POs'), 'PONo', no); };
          var L = function (t) { rc(); return officePoList(t || tP); }, P = function (no, t) { return L(t).pos.filter(function (p) { return p.no === no; })[0]; }, R = function (no) { return L().rfqs.filter(function (r) { return r.no === no; })[0]; };
          db.insert('Items', { ItemCode: 'SV-B10', Name: 'B10 transport', Unit: 'trip', StockTracked: 'No', Status: 'Active' });
          db.insert('Suppliers', [{ SupID: 'SUP-0901', Name: 'B10 Pipe Ltd', Email: 'sales@pipe.test', ContactPerson: 'Mr Pipe', Status: 'Active' }, { SupID: 'SUP-0902', Name: 'B10 Tube Co', Email: '', Status: 'Active' }]);
          var base = function (o) { return Object.assign({ nonce: nn(), sup: 'SUP-0901', date: '2026-11-18', to: 'LOC-YARD', vat: 15, notes: 'B10', lines: [{ item: 'TC-TUBE-3', qty: 10, rate: 900 }, { item: 'SV-B10', qty: 1, unit: 'trip', rate: 2000 }] }, o || {}); };
          // B10-1 setup + access
          var l1 = L(tP), ly = L(tY1);
          EQ('B10-1 first open by PR Staff: RFQ tabs + PO columns + series; PR can make; YW View sees, no money (no rates), cannot make; SC refused',
            [['RFQs', 'RFQLines', 'RFQPrices'].every(function (t) { return db.hasTab(t); }), ['RFQNo', 'MadeBy', 'Nonce', 'CancelReason'].every(function (c) { return db.headers('POs').indexOf(c) >= 0; }), !!find(db.rows('Sequences'), 'SeqKey', 'RFL'),
              l1.can.make, l1.can.head, l1.money, l1.vat, ly.money, ly.can.make, ly.can.recv, ly.items.some(function (i) { return 'last' in i; }), E(function () { L(tS); })].join('|'),
            'true|true|true|true|false|true|15|false|false|false|false|NOACCESS');
          // B10-2 PO save
          var x2 = base(), p1 = (rc(), officePoSave(tP, x2)), p1b = (rc(), officePoSave(tP, x2)), v1 = P(p1.no);
          EQ('B10-2 new PO: Draft, 2 lines, Tk 11,000 + 15% = 12,650; same nonce = same PO; made by PR',
            [/^CAE\/PO\/2026\/\d{3}$/.test(p1.no), v1.st, v1.lines.length, v1.sub, v1.vatAmt, v1.tot, p1b.again === true && p1b.no === p1.no, db.rows('POs').filter(function (p) { return p.Nonce === x2.nonce; }).length, PO(p1.no).MadeBy, v1.lines[0].stock, v1.lines[1].stock].join('|'),
            'true|Draft|2|11000|1650|12650|true|1|b10p|true|false');
          rc(); var e2 = officePoSave(tP, { no: p1.no, ev: v1.ev, sup: 'SUP-0901', date: '2026-11-18', to: 'LOC-YARD', vat: 0, lines: [{ item: 'TC-TUBE-3', qty: 12, rate: 850 }, { item: 'SV-B10', qty: 1, unit: 'trip', rate: 2000 }] }), v2 = P(p1.no);
          EQ('B10-2b edit a Draft: lines replaced (12 x 850 + 2,000 = 12,200, no VAT); old ev = STALE; YW / bad unit / no lines / free line without text refused',
            [v2.sub, v2.vat, v2.tot, db.rows('POLines').filter(function (l) { return l.PONo === p1.no; }).length, e2.ev === v2.ev, E(function () { rc(); officePoSave(tP, { no: p1.no, ev: v1.ev, sup: 'SUP-0901', date: '2026-11-18', lines: [{ item: 'TC-TUBE-3', qty: 1, rate: 1 }] }); }),
              E(function () { rc(); officePoSave(tY, base()); }), E(function () { rc(); officePoSave(tP, base({ lines: [{ item: 'TC-TUBE-3', qty: 1, unit: 'bag', rate: 1 }] })); }), E(function () { rc(); officePoSave(tP, base({ lines: [] })); }),
              E(function () { rc(); officePoSave(tP, base({ lines: [{ qty: 1, rate: 5 }] })); })].join('|'),
            '12200|0|12200|2|true|STALE|NOACCESS|BADINPUT|line 1 unit|BADINPUT|lines|BADINPUT|line 1 description');
          // B10-3 send + email
          rc(); var s3 = officePoSend(tP, p1.no, v2.ev);
          EQ('B10-3 send: Draft -> Sent; then no edit (POSTATE), no 2nd send', [PO(p1.no).Status, E(function () { rc(); officePoSave(tP, { no: p1.no, ev: s3.ev, sup: 'SUP-0901', date: '2026-11-18', lines: [{ item: 'TC-TUBE-3', qty: 1, rate: 1 }] }); }),
            E(function () { rc(); officePoSend(tP, p1.no, s3.ev); })].join('|'), 'Sent|POSTATE|Sent|POSTATE|Sent');
          var sent = [], kQ = QF3_STUB_; QF3_STUB_ = { mail: { aliases: function () { return []; }, me: function () { return 'ops@test'; }, user: function () { return ''; }, name: function () { return 'x.pdf'; }, blob: function (u) { return { url: u }; }, send: function (to, s, b, o) { sent.push([to, s.split(' — ')[0], o.attachments.length, /Dear Mr Pipe/.test(b)].join('~')); } } };
          try {
            rc(); var p3 = officePoSave(tP, base()); rc(); var m3 = officeDocEmail(tP, 'PO', p3.no, {});
            rc(); var p3b = officePoSave(tP, base({ sup: 'SUP-0902' }));
            EQ('B10-3b email a PO: to the supplier\'s email on file, PDF attached, Draft -> Sent; supplier without email = NOEMAIL; YW cannot; PO PDF not to a YW login',
              [sent[0], m3.st, PO(p3.no).Status, E(function () { rc(); officeDocEmail(tP, 'PO', p3b.no, {}); }), E(function () { officeDocEmail(tY, 'PO', p3.no, {}); }), E(function () { officePoPdf(tY1, p3.no); }), !!officePoPdf(tP, p3.no).url].join('|'),
              'sales@pipe.test~Purchase order ' + p3.no + '~1~true|Sent|Sent|NOEMAIL|NOACCESS|NOACCESS|true');
            // B10-4 receive
            var y0 = at('TC-TUBE-3', 'LOC-YARD'), n4 = nn(); rc(); var r4 = officePoReceive(tY, { nonce: n4, no: p1.no, date: '2026-11-19', lines: [{ item: 'TC-TUBE-3', qty: 5 }] }); rc(); var r4b = officePoReceive(tY, { nonce: n4, no: p1.no, date: '2026-11-19', lines: [{ item: 'TC-TUBE-3', qty: 5 }] });
            EQ('B10-4 receive 5 of 12 (YW Staff): Part received, yard +5; the same nonce again = nothing more; more than ordered / a service line / future date refused',
              [r4.st, at('TC-TUBE-3', 'LOC-YARD') - y0, r4b.again === true, at('TC-TUBE-3', 'LOC-YARD') - y0, P(p1.no).lines[0].got, E(function () { rc(); officePoReceive(tY, { nonce: nn(), no: p1.no, date: '2026-11-19', lines: [{ item: 'TC-TUBE-3', qty: 8 }] }); }),
                E(function () { rc(); officePoReceive(tY, { nonce: nn(), no: p1.no, date: '2026-11-19', lines: [{ item: 'SV-B10', qty: 1 }] }); }), E(function () { rc(); officePoReceive(tY, { nonce: nn(), no: p1.no, date: '2026-11-25', lines: [{ item: 'TC-TUBE-3', qty: 1 }] }); }),
                E(function () { rc(); officePoReceive(tY1, { nonce: nn(), no: p1.no, date: '2026-11-19', lines: [{ item: 'TC-TUBE-3', qty: 1 }] }); })].join('|'),
              'Part received|5|true|5|5|OVER|TC-TUBE-3|BADINPUT|line 1|BADINPUT|date|NOACCESS');
            rc(); var r4c = officePoReceive(tP, { nonce: nn(), no: p1.no, date: '2026-11-20', lines: [{ item: 'TC-TUBE-3', qty: 7 }] });
            rc(); var p4 = officePoSave(tP, base({ lines: [{ item: 'SV-B10', qty: 1, unit: 'trip', rate: 3000 }] })); rc(); var r4d = officePoReceive(tP, { nonce: nn(), no: p4.no, date: '2026-11-20', lines: [] });
            EQ('B10-4b the rest -> Received (yard +12 in all); a PO with no stock lines -> Received with no moves; a Received PO takes no more',
              [r4c.st, at('TC-TUBE-3', 'LOC-YARD') - y0, r4d.st, db.rows('StockMoves').filter(function (v) { return v.RefNo === p4.no; }).length, E(function () { rc(); officePoReceive(tP, { nonce: nn(), no: p1.no, date: '2026-11-20', lines: [{ item: 'TC-TUBE-3', qty: 1 }] }); })].join('|'),
              'Received|12|Received|0|POSTATE|Received');
            // B10-5 cancel / close
            rc(); var p5 = officePoSave(tP, base()), v5 = P(p5.no); rc(); var p5b = officePoSave(tP, base()); rc(); officePoReceive(tP, { nonce: nn(), no: p5b.no, date: '2026-11-20', lines: [{ item: 'TC-TUBE-3', qty: 2 }] });
            rc(); var p5c = officePoSave(tP, base()); rc(); officeBillSave(tP, { nonce: 'btenbill' + '0000000000001', sup: 'SUP-0901', date: '2026-11-20', po: p5c.no, amt: 100 });
            EQ('B10-5 cancel: PR Staff refused; PR Head: Draft -> Cancelled (reason); part received -> Closed; a PO with a bill -> POBILL; Received -> POSTATE; reason needed',
              [E(function () { rc(); officePoCancel(tP, p5.no, v5.ev, 'x'); }), E(function () { rc(); officePoCancel(tH, p5.no, v5.ev, ''); }), (rc(), officePoCancel(tH, p5.no, v5.ev, 'Not needed')).st, PO(p5.no).CancelReason,
                (rc(), officePoCancel(tH, p5b.no, P(p5b.no).ev, 'Rest not coming')).st, E(function () { rc(); officePoCancel(tH, p5c.no, P(p5c.no).ev, 'x'); }), E(function () { rc(); officePoCancel(tH, p1.no, P(p1.no).ev, 'x'); }), E(function () { officePoPdf(tP, p5.no); })].join('|'),
              'NOACCESS|BADINPUT|reason|Cancelled|Not needed|Closed|POBILL|' + find(db.rows('Bills'), 'PONo', p5c.no).BillID + '|POSTATE|Received|POSTATE|Cancelled');
            // B10-6 RFQ
            var xr = { nonce: nn(), date: '2026-11-18', due: '2026-11-25', to: 'LOC-YARD', sups: ['SUP-0901', 'SUP-0902'], notes: 'B10 RFQ', lines: [{ item: 'TC-TUBE-3', qty: 50 }, { item: 'RL-STD-20', qty: 20 }] };
            rc(); var q1 = officeRfqSave(tP, xr); rc(); var q1b = officeRfqSave(tP, xr), rv = R(q1.no), la = rv.lines[0].id, lb = rv.lines[1].id;
            EQ('B10-6 RFQ: Draft with 2 suppliers + 2 lines; same nonce = same; one supplier twice / an inactive one / no lines refused',
              [/^CAE\/RFQ\/2026\/001$/.test(q1.no), rv.st, rv.sups.join(), rv.lines.length, q1b.again === true && q1b.no === q1.no, E(function () { rc(); officeRfqSave(tP, Object.assign({}, xr, { nonce: nn(), sups: ['SUP-0901', 'SUP-0901'] })); }),
                E(function () { rc(); officeRfqSave(tP, Object.assign({}, xr, { nonce: nn(), sups: ['SUP-9999'] })); }), E(function () { rc(); officeRfqSave(tP, Object.assign({}, xr, { nonce: nn(), lines: [] })); })].join('|'),
              'true|Draft|SUP-0901,SUP-0902|2|true|BADINPUT|suppliers|BADINPUT|supplier|BADINPUT|lines');
            rc(); var pr1 = officeRfqPrices(tP, { no: q1.no, ev: rv.ev, sup: 'SUP-0901', ref: 'Q-77', days: 7, rates: [{ line: la, rate: 880 }, { line: lb, rate: 1500 }] });
            rc(); var pr2 = officeRfqPrices(tP, { no: q1.no, ev: pr1.ev, sup: 'SUP-0902', rates: [{ line: la, rate: 860 }, { line: lb, rate: null }] }), rv2 = R(q1.no);
            EQ('B10-6b prices from both: 4 rows (one blank = no price); old ev = STALE; a supplier not on the RFQ refused; YW cannot see rates',
              [rv2.replies.length, rv2.replies.filter(function (p) { return p.has; }).length, rv2.replies.filter(function (p) { return p.sup === 'SUP-0902' && p.line === la; })[0].rate, E(function () { rc(); officeRfqPrices(tP, { no: q1.no, ev: rv.ev, sup: 'SUP-0901', rates: [] }); }),
                E(function () { rc(); officeRfqPrices(tP, { no: q1.no, ev: pr2.ev, sup: 'SUP-0001', rates: [] }); }), L(tY1).rfqs.filter(function (r) { return r.no === q1.no; })[0].replies.some(function (p) { return 'rate' in p; })].join('|'),
              '4|3|860|STALE|BADINPUT|supplier|false');
            var na = nn(); rc(); var aw = officeRfqAward(tP, { nonce: na, no: q1.no, ev: pr2.ev, date: '2026-11-19', pick: (function () { var o = {}; o[la] = 'SUP-0902'; o[lb] = 'SUP-0901'; return o; })() });
            rc(); var aw2 = officeRfqAward(tP, { nonce: na, no: q1.no, ev: pr2.ev, date: '2026-11-19', pick: {} }), A0 = P(aw.pos[0]), A1 = P(aw.pos[1]);
            EQ('B10-6c award cheapest per line: 2 Draft POs (SUP-0901 standards @ 1,500; SUP-0902 tubes @ 860), RFQ Awarded with them; same nonce = same POs; no price -> NOPRICE; awarded RFQ cannot be cancelled',
              [aw.pos.length, A0.sup + ':' + A0.lines[0].item + ':' + A0.lines[0].rate + ':' + A0.rfq, A1.sup + ':' + A1.lines[0].item + ':' + A1.lines[0].q + ':' + A1.lines[0].rate, R(q1.no).st, R(q1.no).pos.join() === aw.pos.join(), aw2.again === true && aw2.pos.join() === aw.pos.join(),
                db.rows('POs').filter(function (p) { return p.RFQNo === q1.no; }).length, E(function () { rc(); var q = officeRfqSave(tP, Object.assign({}, xr, { nonce: nn() })), v = R(q.no), o = {}; o[v.lines[0].id] = 'SUP-0901'; officeRfqAward(tP, { nonce: nn(), no: q.no, ev: v.ev, date: '2026-11-19', pick: o }); }).split('|')[0],
                E(function () { rc(); officeRfqCancel(tH, q1.no, R(q1.no).ev, 'x'); })].join('|'),
              '2|SUP-0901:RL-STD-20:1500:' + q1.no + '|SUP-0902:TC-TUBE-3:50:860|Awarded|true|true|2|NOPRICE|RFQSTATE|Awarded');
            // B10-7 RFQ PDF + register + email
            var q7 = R('CAE/RFQ/2026/002') ? 'CAE/RFQ/2026/002' : '', sp = PDF_SPECS.RFQ(db, q1.no), g = sp.blocks.filter(function (b) { return b.t === 'grid'; })[0];
            sent.length = 0; rc(); var m7 = officeRfqEmail(tP, q7, { note: 'Urgent' });
            EQ('B10-7 RFQ PDF: title, rate column blank, no sign block of ours, footer code CAE-PR-F02 (in the register); email = one per supplier with an email, the other listed; Draft -> Sent; again at once refused',
              [sp.blocks[0].text, g.cols[g.cols.length - 2].h, g.rows[0][g.cols.length - 2] === '' && g.rows[1][g.cols.length - 2] === '', sp.blocks[sp.blocks.length - 1].text, sp.docCtl ? sp.docCtl.code : '-', !!find(db.rows(ODOC_REG_), 'Code', 'CAE-PR-F02'), !!officeRfqPdf(tP, q1.no).url,
                m7.sent.join(), m7.none.join(), sent.length, sent[0].split('~').slice(0, 2).join('~'), m7.st, E(function () { rc(); officeRfqEmail(tP, q7, {}); })].join('|'),
              'REQUEST FOR QUOTATION|Your rate (BDT)|true|Computer-generated document — no signature required.|CAE-PR-F02|true|true|SUP-0901|SUP-0902|1|sales@pipe.test~Request for quotation ' + q7 + '|Sent|SENTNOW');
            rc(); var e7 = officeRfqSave(tP, { no: q7, ev: R(q7).ev, date: '2026-11-18', sups: ['SUP-0901'], lines: [{ id: R(q7).lines[1].id, item: 'RL-STD-20', qty: 25 }] }), v7 = R(q7);
            EQ('B10-7b edit a Sent RFQ: a line kept by id (qty 25), the other gone, supplier dropped; then cancel by PR Head', [v7.lines.length, v7.lines[0].id === R(q7).lines[0].id, v7.lines[0].q, v7.sups.join(), (rc(), officeRfqCancel(tH, q7, e7.ev, 'Not needed')).no === q7, R(q7).st].join('|'), '1|true|25|SUP-0901|true|Cancelled');
          } finally { QF3_STUB_ = kQ; }
          // B10-8 supplier bill from a PO
          rc(); var b8 = officeBillSave(tP, { nonce: 'btenbill' + '0000000000002', sup: 'SUP-0901', inv: 'PIPE-88', date: '2026-11-20', po: p1.no, amt: 10200, vat: 0 });
          EQ('B10-8 a bill recorded against the PO shows on it (amount, unpaid); YW View does not see amounts', [P(p1.no).bills.map(function (b) { return b.id === b8.id && b.inv + ':' + b.amt + ':' + b.st; }).join(), P(p1.no, tY1).bills.some(function (b) { return 'amt' in b; })].join('|'), 'PIPE-88:10200:Unpaid|false');
        } catch (e) { eq('B10 block threw after ' + LAST, String(e && e.stack || e).slice(0, 400), ''); } })();
