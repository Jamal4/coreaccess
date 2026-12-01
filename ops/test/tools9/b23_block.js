        // ---- Batch 23 (1 Dec, harness only): e-stamp / e-sign block. B23-1 rights, B23-2 directors list, B23-3 e-stamped copy, B23-4 seals, B23-5 refusals + normal PDF unchanged
        (function () { var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } }, k5 = QF5_STUB_, got = null;
          try {
            clr(); e6.put('OSG:STF-004', { f: put('B23-SIG4-FILE', png(600, 200), 'image/png', 'sig4'), by: 'seed', at: 1 }); e6.put('OSG:STF-002', { f: put('B23-SIG2-FILE', png(600, 200), 'image/png', 'sig2'), by: 'seed', at: 1 });
            e6.put('OSG_STAMP', { f: put('B23-STAMP-FILE', png(300, 300), 'image/png', 'stamp'), by: 'seed', at: 1 });
            QF5_STUB_ = { make: function (d, what, n, o) { got = { sp: PDF_SPECS[what](d, n), o: o }; return { url: 'https://drive.google.com/file/d/B23FILE' + what + '0000000000/view', file: got.sp.file + '.pdf' }; } };
            var inv = no('Invoice'), ch = no('Challan'), ir = find(db.rows('Invoices'), 'InvNo', inv), pdf0 = ir.PDF;
            eq('B23-1 the 5 calls are on the web API list; a non-director gets NOACCESS for list / e-stamp / seal',
              [['officeSealGet', 'officeSealSave', 'officeSealRemove', 'officeEStampList', 'officeEStampPdf'].every(function (n) { return OFFICE_WEB_API_.indexOf(n) >= 0; }),
                E(function () { officeEStampList(tS); }), E(function () { clr(); officeEStampPdf(tS, 'Invoice', inv, 'STF-004'); }), E(function () { clr(); officeSealSave(tS, 'STF-004', P); }), got === null].join('|'), 'true|NOACCESS|NOACCESS|NOACCESS|true');
            clr(); var L = officeEStampList(tD), ids = L.dirs.map(function (d) { return d.id + (d.sig ? '+' : '-') + (d.seal ? 's' : '') + (d.me ? '*' : ''); });
            eq('B23-2 directors = active Staff with Director / Chairman in the designation (sales / left staff out), signature / seal / me flags, stamp on file',
              [L.stamp, ids.indexOf('STF-002+*') >= 0, ids.indexOf('STF-004+') >= 0, ids.filter(function (x) { return /STF-10/.test(x); }).length].join('|'), 'true|true|true|0');
            clr(); var r = officeEStampPdf(tD, 'Invoice', inv, 'STF-004'), b = got.sp.blocks, last = b[b.length - 1], os2 = b[b.length - 2], lg = db.rows('Log').filter(function (l) { return l.Action === 'E-stamp' && String(l.Ref) === inv; });
            eq('B23-3 e-stamped copy: block at the very end (signature, company stamp when no own seal, name, designation, date), the e-stamp line instead of "no signature required", own file name, not linked, logged, OB23 off after',
              [os2.t, os2.s && os2.s.name, os2.s && os2.s.sig, os2.stamp, os2.headIn + ':' + os2.role + ':' + os2.date, /^E-stamped copy — signed electronically by Md\. Mohosin Miah, Managing Director, on 20 November 2026\.$/.test(last.text),
                b.some(function (x) { return x.text === OSG_LINE_; }), / \(e-stamp Md\. Mohosin Miah\)$/.test(got.sp.file), got.o.noLink, find(db.rows('Invoices'), 'InvNo', inv).PDF === pdf0, lg.length, /company stamp · made by dir6@t\.com/.test(String(lg[0] && lg[0].Details)), r.by, OB23_ON_ === null].join('|'),
              'osign|Md. Mohosin Miah|B23-SIG4-FILE|B23-STAMP-FILE|true::20 November 2026|true|false|true|true|true|1|true|Md. Mohosin Miah|true');
            clr(); var sv = officeSealSave(tD, 'STF-004', P), sk = e6.get('OSG_SEAL:STF-004'); clr(); officeEStampPdf(tD, 'Challan', ch, 'STF-004'); var b2 = got.sp.blocks, o2 = b2[b2.length - 2];
            clr(); var e1 = E(function () { officeSealSave(tD, 'STF-101', P); }); clr(); var g1 = officeSealGet(tD, 'STF-004'); clr(); officeSealRemove(tD, 'STF-004'); clr(); var L2 = officeEStampList(tD).dirs.filter(function (d) { return d.id === 'STF-004'; })[0];
            eq('B23-4 a director\'s own seal: saved by a Director (logged), used on the next e-stamp (challan, posted), a non-director staff refused, read back with its picture, removed -> off',
              [sv.on, !!sk && o2.stamp === sk.f, o2.stamp !== 'B23-STAMP-FILE', db.rows('Log').some(function (l) { return l.Action === 'Director seal' && l.Ref === 'STF-004'; }), e1, g1.on && /^data:image\/png;base64,/.test(g1.img), L2.seal].join('|'), 'true|true|true|true|NOSTAFF|true|false');
            clr(); e6.put('OSG:STF-002', { off: 1 }); var e2 = E(function () { officeEStampPdf(tD, 'Invoice', inv, 'STF-002'); });
            clr(); var e3 = E(function () { officeEStampPdf(tD, 'Track', inv, 'STF-004'); }), e4 = E(function () { officeEStampPdf(tD, 'Invoice', 'CAE/INV/2026/999', 'STF-004'); });
            var dcx = createChallan(db, { jobNo: find(db.rows('Challans'), 'ChallanNo', ch).JobNo, date: '02-Dec-2026', lines: [{ itemCode: 'RL-STD-20', qty: 1 }] }); clr(); var e5 = E(function () { officeEStampPdf(tD, 'Challan', dcx, 'STF-004'); });
            var st0 = ir.Status; ir.Status = 'Cancelled'; clr(); var e7 = E(function () { officeEStampPdf(tD, 'Invoice', inv, 'STF-004'); }); ir.Status = st0;
            var nb = PDF_SPECS.Invoice(db, inv).blocks;
            eq('B23-5 refused: director without signature NOSIG, other document kind, unknown no., draft challan, cancelled invoice; the normal PDF still ends "no signature required" with no e-stamp block',
              [e2, e3, e4, e5, e7, nb[nb.length - 1].text === OSG_LINE_, nb.some(function (x) { return !!x.date || /^E-stamped/.test(String(x.text || '')); })].join('|'), 'NOSIG|BADINPUT|what|NOTFOUND|ESTATE|Draft|ESTATE|Cancelled|true|false');
          } catch (e) { eq('B23 crash', String(e && e.message || e).slice(0, 200), 'no crash'); } finally { QF5_STUB_ = k5; OB23_ON_ = null; } })();
