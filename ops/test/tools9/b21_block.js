        // ---- Batch 21 (30 Nov, harness only): B21-1 access, B21-2 texts by document + scope, B21-3 Settings › Email texts, B21-4 sent as typed, B21-5 black print + carry-overs
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['b21d@t.com', 'b21a@t.com', 'b21v@t.com', 'b21s@t.com', 'b21s1@t.com', 'b21p@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tD = add(em[0], oDir_()), tA = add(em[1], { AC: 2 }), tV = add(em[2], { AC: 1 }), tS = add(em[3], { SC: 2 }), tS1 = add(em[4], { SC: 1 }), tP = add(em[5], { PR: 2 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var T = function (f) { var n = LAST; try { f(); } catch (e) { eq('B21 crash after ' + (n || 'start').slice(0, 6), String(e && e.message || e).slice(0, 160), 'no crash'); } };
          var first = function (t, f) { return db.rows(t).filter(f)[0]; }, C = 'CUST-0961';
          var inv = first('Invoices', function (i) { return i.CustID === C && i.Status !== 'Cancelled'; }), mr = first('Payments', function (p) { return p.Direction === 'In' && p.PartyID === C && !payVoid_(p.ChequeStatus); });
          var jh = find(db.rows('Jobs'), 'QuoteNo', 'CAE/Q/2026/961').JobNo, dc = first('Challans', function (c) { return c.JobNo === jh && c.Kind === 'Delivery'; });
          var X = function (t, w, n) { rc(); return officeEmailText(t, w, n).text; };
          T(function () {
            EQ('B21-1 officeEmailText on the web list; an AC view login / SC view login / PR on a quote refused; bad document; Director reads',
              [OFFICE_WEB_API_.indexOf('officeEmailText') >= 0, E(function () { X(tV, 'Invoice', String(inv.InvNo)); }), E(function () { X(tS1, 'Quote', 'CAE/Q/2026/961'); }), E(function () { X(tP, 'Quote', 'CAE/Q/2026/961'); }),
                E(function () { X(tD, 'Letter', 'x'); }), E(function () { X(tD, 'Invoice', 'CAE/INV/2026/999'); }), E(function () { X(tD, 'Invoice', String(inv.InvNo)); })].join('|'),
              'true|NOACCESS|NOACCESS|NOACCESS|BADINPUT|document|NOTFOUND|ok');
          });
          T(function () {
            db.insert('Customers', { CustID: 'CUST-0981', Name: 'B21 Client Ltd', ContactPerson: 'Mr Rahman', PaymentDays: 10, Status: 'Active' });
            db.insert('Sites', { SiteID: 'SITE-0981', CustID: 'CUST-0981', Project: 'Tower B', Address: 'Gulshan' });
            var Y = { CustID: 'CUST-0981', SiteID: 'SITE-0981' };
            testQuote_(db, 'CAE/Q/2026/981', 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 90]], Object.assign({ Attention: 'Eng. Karim' }, Y));
            testQuote_(db, 'CAE/Q/2026/982', 'Sale', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, '', 1000]], Object.assign({ VATPct: 0, CashOK: 'Yes', Rev: 2 }, Y));
            testQuote_(db, 'CAE/Q/2026/983', 'Project', [['', 'Scaffold works', 'lot', 1, '', 50000]], Object.assign({ VATIncl: 'Yes' }, Y));
            var q1 = X(tS, 'Quote', 'CAE/Q/2026/981'), q2 = X(tS, 'Quote', 'CAE/Q/2026/982'), q3 = X(tD, 'Quote', 'CAE/Q/2026/983');
            EQ('B21-2a quote texts: contact = attention, project, no., total, scope by type, VAT on top / none / included, cash or not, revision text, validity; no {{field}} left',
              [/^Dear Eng\. Karim,\n\nPlease find attached our quotation CAE\/Q\/2026\/981 for Tower B\./.test(q1), /hire of the scaffolding/.test(q1), /Total: Tk 1,035 \(plus VAT 15%\)/.test(q1), /pay order in the name of Core Access/.test(q1), /valid for \d+ days/.test(q1),
                /^Dear Mr Rahman,\n\nPlease find attached our revised quotation CAE\/Q\/2026\/982 Rev 2/.test(q2), /supply of the goods/.test(q2), /\(no VAT\)/.test(q2), /or cash/.test(q2),
                /scaffolding works described/.test(q3), /including VAT 15%/.test(q3), /\{\{/.test(q1 + q2 + q3), /Best regards,$/.test(q1)].join('|'),
              'true|true|true|true|true|true|true|true|true|true|true|false|true');
            var ti = X(tA, 'Invoice', String(inv.InvNo)), tr = X(tA, 'Receipt', String(mr.PayID)), tc = X(tD, 'Challan', String(dc.ChallanNo));
            EQ('B21-2b invoice (no., amount, due by), receipt (thanks, amount, date), challan (delivery challan, date); none keeps a {{field}}',
              [ti.indexOf(String(inv.InvNo)) > 0, /Amount payable: Tk [\d,.]+ \(/.test(ti), /due by \d{1,2} [A-Z][a-z]{2} 20\d\d\./.test(ti), /Thank you for your payment of Tk [\d,.]+ received on \d/.test(tr), tr.indexOf(String(mr.PayID)) > 0,
                /our delivery challan /.test(tc), /\{\{/.test(ti + tr + tc)].join('|'), 'true|true|true|true|true|true|false');
          });
          T(function () {
            rc(); var g = officeSetGet(tD), F = function (k) { return g.f.filter(function (x) { return x.k === k; })[0]; };
            EQ('B21-3a Settings: an Email texts group (10 documents + scope / VAT / payment lines), each shows its standard text; the Director only',
              [g.f.filter(function (x) { return x.g === 'mail'; }).length, F('EmailInvoice').ty, F('EmailInvoice').v === oB21Def_('EmailInvoice'), F('EmailScopeRental').v.length > 10, E(function () { rc(); officeSetGet(tA); })].join('|'), '19|m|true|true|NOACCESS');
            rc(); var s1 = officeSetSave(tD, { ev: g.ev, v: { EmailInvoice: 'Dear {{Contact}},\n\nInvoice {{No}} for {{Project}}: {{Amount}}.\n{{Ref}}\n\nThanks,' } });
            var t1 = X(tA, 'Invoice', String(inv.InvNo)), r1 = String(find(db.rows('Settings'), 'Key', 'EmailInvoice').Value);
            rc(); var e1 = E(function () { officeSetSave(tD, { ev: officeSetGet(tD).ev, v: { EmailPO: 'Dear {{Supplier}}' } }); });
            rc(); var g2 = officeSetGet(tD); rc(); var s2 = officeSetSave(tD, { ev: g2.ev, v: { EmailInvoice: oB21Def_('EmailInvoice') } });
            EQ('B21-3b a changed text is used at once (empty-field line left out, new lines kept); an unknown {{field}} refused; the standard text typed back = blank again; logged',
              [s1.saved.join(), /^Dear .+,\n\nInvoice CAE\/INV\/.+: Tk [\d,.]+\.\n\nThanks,$/.test(t1), r1.indexOf('\n') > 0, e1, s2.saved.join(), oUncell_(find(db.rows('Settings'), 'Key', 'EmailInvoice').Value), /Amount payable/.test(X(tA, 'Invoice', String(inv.InvNo))),
                db.rows('Log').filter(function (l) { return l.Action === 'Setting' && l.Ref === 'EmailInvoice'; }).length].join('|'),
              'EmailInvoice|true|true|BADTOKEN|Supplier|EmailInvoice||true|2');
          });
          T(function () {
            var sent = [], kQ = QF3_STUB_; QF3_STUB_ = { mail: { aliases: function () { return []; }, me: function () { return 'ops@test'; }, user: function () { return ''; }, name: function () { return 'x.pdf'; }, blob: function (u) { return { url: u }; }, send: function (to, s, b) { sent.push(b); } } };
            try {
              e5.cdel('ODE:Receipt:' + mr.PayID); var B = 'Dear Sir,\n\nOur own words for ' + mr.PayID + '.\n\nBest regards,';
              rc(); var a = E(function () { officeDocEmail(tA, 'Receipt', String(mr.PayID), { to: 'acc@y.com', body: B }); });
              rc(); e5.cdel('ODE:Receipt:' + mr.PayID); var b = E(function () { officeDocEmail(tA, 'Receipt', String(mr.PayID), { to: 'acc@y.com', body: '   ' }); }), c = E(function () { officeDocEmail(tA, 'Receipt', String(mr.PayID), { to: 'acc@y.com', body: new Array(4002).join('x') }); });
              EQ('B21-4 the typed message is sent as it is + the company signature; a blank / too long message refused (nothing sent)',
                [a, sent.length, sent[0].indexOf(B + '\n\n') === 0, sent[0].length > B.length + 20, b, c].join('|'), 'ok|1|true|true|BADINPUT|message|BADINPUT|message');
            } finally { QF3_STUB_ = kQ; }
          });
          T(function () {
            var t = find(db.rows('Terms'), 'ClauseID', 'TC-0001') || db.rows('Terms').filter(function (x) { return !blank(x.ClauseID); })[0];
            rc(); var n1 = E(function () { officeTermSave(tD, { id: String(t.ClauseID), ev: oB15TEv_(t), title: oUncell_(t.Title), text: '[Description of the works, approx. [area] m².]', act: true }); });
            rc(); var n2 = E(function () { officeTermSave(tD, { id: String(t.ClauseID), ev: oB15TEv_(find(db.rows('Terms'), 'ClauseID', t.ClauseID)), title: oUncell_(t.Title), text: '[Description of the works], approx. [area] m².', act: true }); });
            EQ('B21-5 print in pure black (text, rules, headings; fills kept light); no field inside a field (term save refused, project 1.1 standard text fixed); contract cancel adds Cancelled to the Jobs list itself',
              [['ink', 'teal', 'accent', 'grey', 'line'].every(function (k) { return PDF_C[k] === '#000000'; }), PDF_C.band, n1, n2, /\[[^\]]*\[/.test(TC_PROJECT_.replace['1.1']), /ensureAllowed_\(db, 'Jobs', 'Status', \['Completed', 'Cancelled'\]\)/.test(String((typeof OFFICE_G_ === 'object' && OFFICE_G_.officeContractCancel && OFFICE_G_.officeContractCancel.officeRaw_) || officeContractCancel) + String(officeContractCancel))].join('|'),
              'true|#F3F5F6|NESTED|ok|false|true');
          });
        } catch (e) { eq('B21 crash after ' + (LAST || 'start').slice(0, 6), String(e && e.message || e).slice(0, 160), 'no crash'); } })();
