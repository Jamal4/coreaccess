        // ---- Batch 3 (29 Nov, harness only): B3-1 auto rows from contracts, B3-2 overrides / hide / reset, B3-3 partner rows + access, B3-4 PDF spec (amounts on / off)
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b3d@t.com', 'b3s@t.com', 'b3v@t.com', 'b3y@t.com'], tD3 = add(em[0], oDir_()), tS3 = add(em[1], { SC: 2 }), tV3 = add(em[2], { SC: 1 }), tY3 = add(em[3], { YW: 2 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          oCtUp_(db); ['Status', 'ClientWONo', 'ClientWODate', 'ContractValue', 'JobType', 'SiteID', 'QuoteNo'].forEach(function (c) { db.ensureColumn('Jobs', c); });
          db.insert('Sites', [{ SiteID: 'SITE-B31', CustID: 'CUST-0001', Project: 'B3 Tower', Address: 'Gulshan' }]);
          db.insert('Quotes', [{ QuoteNo: 'CAE/Q/2026/881', Rev: 0, QuoteType: 'Rental', CustID: 'CUST-0001', SiteID: 'SITE-B31', Subject: 'Ringlock access scaffold', Status: 'Accepted', QuoteDate: new Date(2025, 2, 1), VATPct: 0.15 }]);
          db.insert('Jobs', [{ JobNo: 'CAE/J/2025/881', QuoteNo: 'CAE/Q/2026/881', CustID: 'CUST-0001', SiteID: 'SITE-B31', JobType: 'Rental', Status: 'Off-hire', OrderKind: 'WO', ClientWONo: 'WO-1', ClientWODate: new Date(2025, 2, 5), ContractValue: 500000 },
            { JobNo: 'CAE/J/2026/882', CustID: 'CUST-0001', JobType: 'Sale', Status: 'Awaiting order', OrderKind: 'PO', ClientWONo: 'PO-2', ClientWODate: new Date(2026, 5, 1), ContractValue: 80000 },
            { JobNo: 'CAE/J/2026/883', CustID: 'CUST-0001', JobType: 'Project', Status: 'On hire', OrderKind: 'WO', ClientWONo: 'WO-3', ClientWODate: new Date(2026, 1, 1), ContractValue: 120000 },
            { JobNo: 'CAE/J/2026/884', CustID: 'CUST-0001', JobType: 'Rental', Status: 'Cancelled', OrderKind: 'WO', ClientWONo: 'WO-4', ContractValue: 1 },
            { JobNo: 'CAE/J/2026/885', CustID: 'CUST-0001', JobType: 'Rental', Status: 'On hire' }]);
          var ch = function (no, k, d, j, st) { return { ChallanNo: no, Kind: k, ChallanDate: d, JobNo: j, Status: st || 'Posted' }; };
          db.insert('Challans', [ch('B3-1', 'Delivery', new Date(2025, 3, 1), 'CAE/J/2025/881'), ch('B3-2', 'Return', new Date(2026, 0, 10), 'CAE/J/2025/881'), ch('B3-3', 'Return', new Date(2027, 0, 1), 'CAE/J/2025/881', 'Draft'),
            ch('B3-4', 'Delivery', '20-Jul-2026', 'CAE/J/2026/882'), ch('B3-5', 'Delivery', new Date(2026, 2, 1), 'CAE/J/2026/883')]);
          var mine = function (r) { return r.rows.filter(function (x) { return /\/88\d$/.test(x.job) || x.src === 'Partner'; }); }, by = function (r, j) { return r.rows.filter(function (x) { return x.job === j; })[0]; };
          var R = officeTrackList(tD3), a1 = by(R, 'CAE/J/2025/881'), a2 = by(R, 'CAE/J/2026/882'), a3 = by(R, 'CAE/J/2026/883');
          EQ('B3-1 auto: contracts only (no cancelled, no order-less job); years from posted challans; status auto; scope = quote subject; amount for money logins (SC sees prices)',
            [mine(R).length, !!by(R, 'CAE/J/2026/884'), !!by(R, 'CAE/J/2026/885'), [a1.client !== '', a1.project, a1.scope, a1.from, a1.to, a1.status, a1.amount].join('/'), [a2.from, a2.to, a2.status, a2.scope].join('/'),
              [a3.from, a3.to, a3.status].join('/'), 'amount' in by(officeTrackList(tV3), 'CAE/J/2026/883')].join('|'),
            '3|false|false|true/B3 Tower/Ringlock access scaffold/2025/2026/Completed/500000|2026/2026/Completed/Sale scaffolding|2026//Ongoing|true');
          EQ('B3-1b access: Yard refused; SC View can not save / delete / is not a writer', [E(function () { officeTrackList(tY3); }), E(function () { officeTrackSave(tV3, { src: 'Partner', client: 'X', project: 'Y', partner: 'Pro25' }); }), officeTrackList(tV3).can, R.can].join('|'), 'NOACCESS|NOACCESS|false|true');
          var s1 = officeTrackSave(tS3, { src: 'Own', job: 'CAE/J/2026/883', scope: 'Boiler house scaffold, 2,000 m²', status: 'Completed', to: 2026, ev: a3.ev, amount: 1 });
          var b3 = by(officeTrackList(tD3), 'CAE/J/2026/883');
          EQ('B3-2 override: typed fields win, blank = auto; SC staff may type the amount; 2nd save without ev = STALE',
            [/^TR-\d{4}$/.test(s1.id), b3.scope, b3.status, b3.to, b3.client === a3.client, b3.amount, E(function () { officeTrackSave(tS3, { src: 'Own', job: 'CAE/J/2026/883', scope: 'x', ev: a3.ev }); })].join('|'),
            'true|Boiler house scaffold, 2,000 m²|Completed|2026|true|1|STALE');
          officeTrackSave(tD3, { id: s1.id, src: 'Own', job: 'CAE/J/2026/883', scope: b3.scope, status: 'Completed', to: 2026, hide: true, amount: 150000, cur: 'BDT', ev: b3.ev });
          var b3h = by(officeTrackList(tD3), 'CAE/J/2026/883');
          OTR_OPT_ = { amounts: true, day: '2026-11-29' }; var spH = PDF_SPECS.Track(db, ''); OTR_OPT_ = null;
          EQ('B3-2b hide + amount by Director: listed (hide on) but not in the PDF; amount typed wins', [b3h.hide, b3h.amount, JSON.stringify(spH.blocks).indexOf('Boiler house') < 0].join('|'), 'true|150000|true');
          officeTrackDel(tD3, s1.id, b3h.ev); var b3r = by(officeTrackList(tD3), 'CAE/J/2026/883');
          EQ('B3-2c reset to auto: own row back to the auto values', [b3r.scope, b3r.status, b3r.to, b3r.hide, b3r.amount, b3r.id].join('|'), 'Project scaffolding|Ongoing||false|120000|');
          var p1 = officeTrackSave(tS3, { src: 'Partner', partner: 'Edipro E&C', client: 'B3 Land Authority', project: 'B3 Marina tunnel', scope: 'Scaffold engineering', from: 2019, to: 2021, status: 'Completed' });
          var p2 = officeTrackSave(tD3, { src: 'Partner', partner: 'Pro25', client: 'B3 Port', project: 'B3 Pier demolition', scope: 'Controlled demolition', from: 2024, status: 'Ongoing', amount: 2500000, cur: 'SGD' });
          var P = officeTrackList(tD3), pa = P.rows.filter(function (x) { return x.src === 'Partner'; });
          EQ('B3-3 partner rows: saved, own rows first, newest first; bad input refused', [pa.length, pa[0].project, pa[0].cur + ' ' + pa[0].amount, pa[1].to, P.rows[0].src,
            E(function () { officeTrackSave(tS3, { src: 'Partner', partner: 'Pro25', client: '', project: 'x' }); }), E(function () { officeTrackSave(tS3, { src: 'Partner', partner: 'Pro25', client: 'c', project: 'p', from: 2022, to: 2020 }); }),
            E(function () { officeTrackSave(tS3, { src: 'Partner', partner: 'Pro25', client: 'c', project: 'p', from: 1800 }); }), E(function () { officeTrackSave(tS3, { src: 'Own', job: 'CAE/J/2026/884' }); })].join('|'),
            '2|B3 Pier demolition|SGD 2500000|2021|Own|BADINPUT|client|BADINPUT|end year|BADINPUT|start year|NOTFOUND');
          var p3 = officeTrackSave(tD3, { src: 'Partner', partner: 'Edipro E&C', client: 'B3 Takenaka', project: 'B3 Terminal 5', sector: 'Airport', scope: 'Subcontract', from: 2027, to: 2030, status: 'Upcoming', amount: 7000000, cur: 'SGD' });
          var P3 = officeTrackList(tD3), u3 = P3.rows.filter(function (x) { return x.id === p3.id; })[0];
          EQ('B3-3b upcoming 2027-2030 with sector; listed first among partners; Completed in the future refused', [u3.status, u3.from + '-' + u3.to, u3.sector, P3.rows.filter(function (x) { return x.src === 'Partner'; })[0].id === p3.id,
            E(function () { officeTrackSave(tS3, { src: 'Partner', partner: 'Pro25 Services', client: 'c', project: 'p', from: 2028, status: 'Completed' }); }), E(function () { officeTrackSave(tS3, { src: 'Partner', partner: 'Pro25 Services', client: 'c', project: 'p', from: 2040 }); })].join('|'),
            'Upcoming|2027-2030|Airport|true|BADINPUT|status|BADINPUT|start year');
          OTR_OPT_ = { amounts: false, partners: true, day: '2026-11-29' }; var sp0 = PDF_SPECS.Track(db, ''), j0 = JSON.stringify(sp0.blocks);
          OTR_OPT_ = { amounts: true, partners: false, day: '2026-11-29' }; var sp1 = PDF_SPECS.Track(db, ''), j1 = JSON.stringify(sp1.blocks); OTR_OPT_ = null;
          var g0 = sp0.blocks.filter(function (b) { return b.t === 'grid'; }), g1 = sp1.blocks.filter(function (b) { return b.t === 'grid'; }), wsum = function (g) { return g.cols.reduce(function (s, c) { return s + c.w; }, 0); };
          EQ('B3-4 PDF: no amounts unless asked; partner section with its own heading; periods; widths fit; last line computer-generated; amounts + no partners',
            [g0.length, j0.indexOf('5,00,000') < 0 && j0.indexOf('Amount') < 0, j0.indexOf('Edipro group') >= 0, j0.indexOf('2025 – 2026') >= 0, j0.indexOf('2024 – ongoing') >= 0 && j0.indexOf('2027 – 2030 (upcoming)') >= 0 && j0.indexOf('Airport') >= 0, g0.every(function (g) { return wsum(g) <= 482; }),
              sp0.blocks[sp0.blocks.length - 1].text === OSG_LINE_, g1.length, j1.indexOf('SGD') < 0 && j1.indexOf('5,00,000') >= 0, g1.every(function (g) { return wsum(g) <= 482; }), sp0.file].join('|'),
            '2|true|true|true|true|true|true|1|true|true|CAE Track Record 2026-11-29');
          OTR_OPT_ = { amounts: true, partners: true, day: '2026-11-29' }; var j2 = JSON.stringify(PDF_SPECS.Track(db, '').blocks); OTR_OPT_ = null;
          EQ('B3-4c amounts: foreign currency in thousands (SGD 2,500,000), Tk in lakh (5,00,000.00)', [j2.indexOf('SGD 2,500,000') >= 0, j2.indexOf('SGD 25,00,000') < 0, j2.indexOf('5,00,000.00') >= 0].join('|'), 'true|true|true');
          db.insert('Sites', [{ SiteID: 'SITE-B32', CustID: 'CUST-0001', Project: 'EMH000921/1', Address: 'Aftab Nagar' }]);
          db.insert('Quotes', [{ QuoteNo: 'CAE/Q/2026/886', Rev: 0, QuoteType: 'Project', CustID: 'CUST-0001', SiteID: 'SITE-B32', Subject: 'Scaffold work \u2014 EMH000921/1', Status: 'Accepted', VATPct: 0.15 }]);
          db.insert('Jobs', [{ JobNo: 'CAE/J/2026/886', QuoteNo: 'CAE/Q/2026/886', CustID: 'CUST-0001', SiteID: 'SITE-B32', JobType: 'Project', Status: 'On hire', OrderKind: 'WO', ClientWONo: 'WO-6' }]);
          var c6 = by(officeTrackList(tD3), 'CAE/J/2026/886');
          EQ('B3-1b project = a name, never the client ref / quote no. (site project EMH000921/1 -> the site location; the ref cut from the scope)', [c6.project, c6.scope, oTrCode_('EMH000921/1'), oTrCode_('CAE/Q/2026/007'), oTrCode_('B3 Tower'), oTrCode_('Terminal 5'), oTrCode_('SIN 60'), oTrCode_('SG1, SG2')].join('|'),
            'Aftab Nagar|Scaffold work|true|true|false|false|false|false');
          var mk = 0, kq = QF5_STUB_; QF5_STUB_ = { make: function (d, w, n, o) { mk++; return { url: 'https://docs.google.com/x' + mk, doc: '', file: w + '.pdf', amt: OTR_OPT_.amounts, noLink: o && o.noLink }; } };
          var u1, u2; try { u1 = officeTrackPdf(tV3, { amounts: true }); u2 = officeTrackPdf(tD3, { amounts: true }); } finally { QF5_STUB_ = kq; }
          EQ('B3-4b officeTrackPdf: SC View may make it, never with amounts; Director with; on the web API list', [!!u1.url, mk, OTR_OPT_ === null, ['officeTrackList', 'officeTrackSave', 'officeTrackDel', 'officeTrackPdf'].every(function (n) { return OFFICE_WEB_API_.indexOf(n) >= 0; })].join('|'), 'true|2|true|true');
        } catch (e) { eq('B3 block crashed after ' + LAST, String(e && e.stack || e), ''); } })();
