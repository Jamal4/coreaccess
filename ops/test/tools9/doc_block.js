        // ---- Batch 1 document rules (29 Nov, harness only): DOC-1 no signature / stamp / name block + one line, DOC-2 email any document, DOC-3 cancel a quote
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var em = ['docd@t.com', 'doca@t.com', 'docv@t.com', 'docs@t.com', 'docs1@t.com'], rc = function () { em.forEach(function (e) { e5.cdel('OQEW:' + e); }); };
          var tD = add(em[0], oDir_()), tA = add(em[1], { AC: 2 }), tV = add(em[2], { AC: 1 }), tS = add(em[3], { SC: 2 }), tS1 = add(em[4], { SC: 1 });
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var first = function (t, f) { return db.rows(t).filter(f)[0]; }, C = 'CUST-0961';
          var inv = first('Invoices', function (i) { return i.CustID === C && i.Status !== 'Cancelled' && i.Kind === 'Hire'; }), mr = first('Payments', function (p) { return p.Direction === 'In' && p.PartyID === C && !payVoid_(p.ChequeStatus); });
          var jh = find(db.rows('Jobs'), 'QuoteNo', 'CAE/Q/2026/961').JobNo, dc = first('Challans', function (c) { return c.JobNo === jh && c.Kind === 'Delivery' && c.Status === 'Posted'; });
          // DOC-1 every system document: our sign block gone, the other side's boxes kept, the one line last
          T0(function () {
            var k = OSG_SIGN_; OSG_SIGN_ = false;
            try {
              var pi = quoteToPI(db, 'CAE/Q/2026/961', { amount: 100, date: new Date(2026, 9, 1) }), sp = { Quote: 'CAE/Q/2026/961', PI: pi, Invoice: String(inv.InvNo), Receipt: String(mr.PayID), Challan: String(dc.ChallanNo) };
              var bad = Object.keys(sp).filter(function (w) { var b = PDF_SPECS[w](db, sp[w]).blocks, last = b[b.length - 1];
                return b.some(function (x) { return x.t === 'osign' || oSgIsOurs_(x); }) || last.text !== 'Computer-generated document — no signature required.'; });
              var q = PDF_SPECS.Quote(db, sp.Quote).blocks, ch = PDF_SPECS.Challan(db, sp.Challan).blocks.filter(function (x) { return x.t === 'sig'; })[0];
              EQ('DOC-1 no sign / stamp / name block on any document; one line last; client acceptance + challan receiver boxes kept',
                [bad.join() || 'none', q.some(function (x) { return x.t === 'sig' && x.cols[0].head === 'For the client'; }), ch.cols.map(function (c) { return c.head; }).join('/')].join('|'), 'none|true|Transporter / driver/Received by (client, with seal)');
            } finally { OSG_SIGN_ = k; }
          });
          // DOC-2 email: to = the client's email on file; Draft invoice -> Sent; twice at once refused; view login none; cancelled / no address refused
          T0(function () {
            var sent = [], kQ = QF3_STUB_; QF3_STUB_ = { mail: { aliases: function () { return []; }, me: function () { return 'ops@test'; }, user: function () { return ''; }, name: function () { return 'x.pdf'; }, blob: function (u) { return { url: u }; }, send: function (to, s, b, o) { sent.push([to, s, o.attachments.length, /our invoice|our money receipt|our challan|our proforma/.test(b)].join('~')); } } };
            try {
              db.update('Customers', find(db.rows('Customers'), 'CustID', C), { Email: 'client@x.com', ContactPerson: 'Mr X' }); db.update('Invoices', inv, { Status: 'Draft' });
              rc(); var r = officeDocEmail(tA, 'Invoice', String(inv.InvNo), {});
              EQ('DOC-2a invoice emailed to the client on file, Draft -> Sent', [r.to.join(), sent[0], inv.Status].join('|'), 'client@x.com|client@x.com~Invoice ' + inv.InvNo + ' — Core Access Engineering Ltd.~1~true|Sent');
              EQ('DOC-2b twice at once / view login / bad address', [E(function () { rc(); officeDocEmail(tA, 'Invoice', String(inv.InvNo), {}); }), E(function () { officeDocEmail(tV, 'Invoice', String(inv.InvNo), {}); }), E(function () { officeDocEmail(tA, 'Invoice', String(inv.InvNo), { to: 'not-an-email' }); })].join(), 'SENTNOW,NOACCESS,BADINPUT|to');
              var x1 = E(function () { rc(); officeDocEmail(tA, 'Receipt', String(mr.PayID), { to: 'acc@y.com', note: 'Thanks' }); }), x2 = E(function () { rc(); officeDocEmail(tD, 'Challan', String(dc.ChallanNo), {}); });
              db.update('Customers', find(db.rows('Customers'), 'CustID', C), { Email: '' });
              EQ('DOC-2c receipt + challan emailed; no address on file -> NOEMAIL', [x1, x2, sent.length, sent[1].split('~')[0], E(function () { rc(); officeDocEmail(tA, 'Invoice', String(inv.InvNo), {}); })].join(), 'ok,ok,3,acc@y.com,NOEMAIL');
            } finally { QF3_STUB_ = kQ; }
          });
          // DOC-3 cancel a quote: reason needed; with a live contract / Accepted refused; SC view cannot
          T0(function () {
            testQuote_(db, 'CAE/Q/2026/969', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 1, '', 1250]], { CustID: C, SiteID: 'SITE-0961' });
            var q = function () { return find(db.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/969'); };
            EQ('DOC-3a refused', [E(function () { rc(); officeQuoteCancel(tS, 'CAE/Q/2026/969', ' '); }), E(function () { officeQuoteCancel(tS1, 'CAE/Q/2026/969', 'x'); }), E(function () { var q1 = find(db.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/961'), k = q1.Status; db.update('Quotes', q1, { Status: 'Sent' }); try { rc(); officeQuoteCancel(tS, 'CAE/Q/2026/961', 'x'); } finally { db.update('Quotes', q1, { Status: k }); } }), E(function () { rc(); officeQuoteCancel(tS, 'CAE/Q/2026/961', 'x'); })].join(), 'BADINPUT|reason,NOACCESS,QJOB|' + find(db.rows('Jobs'), 'QuoteNo', 'CAE/Q/2026/961').JobNo + ',QSTATE|Accepted');
            rc(); officeQuoteCancel(tS, 'CAE/Q/2026/969', 'client went elsewhere');
            EQ('DOC-3b cancelled + reason; twice refused', [q().Status, q().CancelReason, E(function () { rc(); officeQuoteCancel(tS, 'CAE/Q/2026/969', 'x'); })].join(), 'Cancelled,client went elsewhere,QSTATE|Cancelled');
          });
          function T0(f) { var n = LAST; try { f(); } catch (e) { eq('DOC crash after ' + (n || 'start').slice(0, 6), String(e && e.message || e).slice(0, 160), 'no crash'); } }
        } catch (e) { eq('DOC block crash after ' + (LAST || 'start').slice(0, 8), String(e && e.message || e).slice(0, 200), 'no crash'); } })();
