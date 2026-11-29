        // ---- Batch 15 (29 Nov, harness only): B15-1 access + web list, B15-2 read, B15-3 save settings (+ log, stale, bad input), B15-4 terms clause, B15-5 number series
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b15d@t.com', 'b15h@t.com', 'b15a@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tD = add(em[0], oDir_()), tH = add(em[1], { HR: 3, AC: 3 }), tA = add(em[2], { AC: 2 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var V = function (k) { var r = find(db.rows('Settings'), 'Key', k); return r ? String(r.Value) : '(none)'; }, LG = function (a) { return db.rows('Log').filter(function (l) { return l.Action === a; }); };
          var G = function () { rc(); return officeSetGet(tD); }, F = function (g, k) { return g.f.filter(function (x) { return x.k === k; })[0]; };
          EQ('B15-1 HR Head / AC refused (read + write); HR Director reads; the 3 calls are on the web list and gate first',
            [E(function () { officeSetGet(tH); }), E(function () { officeSetGet(tA); }), E(function () { officeSetSave(tH, { ev: 1, v: { VATPct: '10' } }); }), E(function () { officeTermSave(tA, { id: 'TC-0001', ev: 1 }); }), E(function () { G(); }),
              ['officeSetGet', 'officeSetSave', 'officeTermSave'].filter(function (f) { return OFFICE_WEB_API_.indexOf(f) < 0 || !/officeGate_|officeSession_/.test(String((OFFICE_G_[f] && OFFICE_G_[f].officeRaw_) || OFFICE_G_[f])); }).join() || 'all'].join('|'),
            'NOACCESS|NOACCESS|NOACCESS|NOACCESS|ok|all');
          var g = G();
          EQ('B15-2 read: VAT 15 (fraction shown as %), late interest 2, bank name blank, rule list, system keys not shown, terms + tokens',
            [F(g, 'VATPct').v, F(g, 'LateInterestPctMonth').v, F(g, 'BankName').v, F(g, 'PartPeriodRule').opts.join('/'), g.f.some(function (x) { return x.k === 'DriveFolderID'; }), g.terms.length > 0, g.toks.indexOf('PaymentDays') >= 0, typeof g.ev].join('|'),
            '15|2||Full period/Pro rata|false|true|true|number');
          var n0 = LG('Setting').length; rc();
          var s1 = officeSetSave(tD, { ev: g.ev, v: { VATPct: '7.5', BankName: 'Dutch-Bangla Bank PLC', BankRoutingNo: '090 26 0434', MilestoneStages: 'Erection:50 | Dismantling:50', PaymentDaysDefault: '7' } });
          var l1 = LG('Setting').slice(n0);
          EQ('B15-3a save: 4 changed (payment days same = not written), VAT kept as 0.075, a missing key added, stages tidied, one Log line each (old -> new); the next read shows 7.5',
            [s1.saved.sort().join(), V('VATPct'), V('BankName'), V('MilestoneStages'), l1.length, l1.filter(function (l) { return l.Ref === 'VATPct'; })[0].Details.split(' · ')[0], F(G(), 'VATPct').v, s1.ev === G().ev].join('|'),
            'BankName,BankRoutingNo,MilestoneStages,VATPct|0.075|Dutch-Bangla Bank PLC|Erection:50|Dismantling:50|4|0.15 → 0.075|7.5|true');
          var bad = function (v) { rc(); return E(function () { officeSetSave(tD, { ev: G().ev, v: v }); }); };
          EQ('B15-3b refused: old version (STALE), VAT 150, a bad email, stages not 100, blank company name, unknown / system key, letters in a %; nothing written',
            [E(function () { rc(); officeSetSave(tD, { ev: g.ev, v: { VATPct: '10' } }); }), bad({ VATPct: '150' }), bad({ Email: 'not-an-email' }), bad({ MilestoneStages: 'A:40|B:50' }), bad({ CompanyName: ' ' }), bad({ DriveFolderID: 'x' }), bad({ ATPct: '5%' }), V('VATPct'), LG('Setting').length - n0].join('|'),
            'STALE|BADINPUT|VATPct|BADINPUT|Email|BADINPUT|MilestoneStages|BADINPUT|CompanyName|BADINPUT|DriveFolderID|BADINPUT|ATPct|0.075|4');
          rc(); var s3 = officeSetSave(tD, { ev: G().ev, v: { VATPct: '7.5', CompanyName: '=HYPERLINK("x")', BankAccountNo: '0123456789' } });
          EQ('B15-3c the same value again = not written; text starting with = and a digits-only account no. are kept as text (no formula, leading 0 kept)', [s3.saved.sort().join(), V('CompanyName').charAt(0), V('BankAccountNo'), LG('Setting').length - n0].join('|'), "BankAccountNo,CompanyName|'|'0123456789|6");
          rc(); officeSetSave(tD, { ev: G().ev, v: { VATPct: '15', CompanyName: 'Core Access Engineering Ltd.' } });
          var t0 = G().terms.filter(function (t) { return t.act; })[0], ty = String(find(db.rows('Terms'), 'ClauseID', t0.id).QuoteType), nT = termsFor(db, ty).length, m0 = LG('Terms clause').length;
          var T = function (o) { rc(); return E(function () { officeTermSave(tD, Object.assign({ id: t0.id, ev: G().terms.filter(function (t) { return t.id === t0.id; })[0].ev, title: 'T', text: 'x', act: true }, o)); }); };
          var b4 = [T({ text: 'Pay in {{PaymentDays}} days, {{Nope}} too.' }), T({ text: '   ' }), T({ act: 'Yes' }), T({ id: 'TC-9999' }), T({ ev: 1 })].join('|');
          rc(); var u1 = officeTermSave(tD, { id: t0.id, ev: t0.ev, title: 'Payment', text: 'Invoices are payable within {{PaymentDays}} days. [Fill in]', act: false }), r1 = find(db.rows('Terms'), 'ClauseID', t0.id), lg = LG('Terms clause').slice(m0);
          EQ('B15-4 terms: unknown token / blank / bad Active / unknown clause / old version refused; then wording + title saved, untick = Active No (left out of the quote terms), one Log line',
            [b4, r1.Title, r1.Text, r1.Active, u1.t.act, termsFor(db, ty).length === nT - 1, lg.length, /Active Yes → No/.test(lg[0] && lg[0].Details)].join('|'),
            'BADTOKEN|Nope|BADINPUT|text|BADINPUT|active|NOTFOUND|STALE|Payment|Invoices are payable within {{PaymentDays}} days. [Fill in]|No|false|true|1|true');
          rc(); officeTermSave(tD, { id: t0.id, ev: u1.t.ev, title: t0.title, text: t0.text, act: true });
          db.rows('Sequences').filter(function (s) { return /^(PV|CUST)/.test(String(s.SeqKey)); }).forEach(function (s) { db.rows('Sequences').splice(db.rows('Sequences').indexOf(s), 1); });
          db.insert('Sequences', [{ SeqKey: 'PV-2025', Prefix: 'CAE/PV/', Year: '2025', Pad: 3, LastNo: 9 }, { SeqKey: 'CUST', Prefix: 'CUST-', Year: '', Pad: 4, LastNo: 12 }]);
          var sq = G().seq, P = sq.filter(function (s) { return s.key === 'PV'; })[0], C = sq.filter(function (s) { return s.key === 'CUST'; })[0];
          EQ('B15-5 number series: a yearly one with no row for this year starts at 001 (none used yet); a plain one = last + 1; names shown',
            [P.next, P.last, P.yearly, C.last, C.next, C.what].join('|'), 'CAE/PV/2026/001||true|CUST-0012|CUST-0013|Customers');
        } catch (e) { eq('B15 block threw after ' + LAST, String(e && e.stack || e).slice(0, 600), ''); } })();
