        // ---- B51 (25 Dec, harness only): default address / contact, chosen per document.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var F = function (fn) { try { fn(); return 'ok'; } catch (x) { return String(x.message).split('|').slice(0, 2).join('|'); } };
          var A = function (o) { var a = { country: 'Bangladesh', area: o.area, district: 'Dhaka' }; if (o.main) a.main = true; if (o.old) a.old = true; return a; };
          var x = oB50In_({ addresses: [A({ area: 'One' }), A({ area: 'Two' }), A({ area: 'Three', main: true, old: true })], contacts: [{ name: 'Old', main: true, left: true }, { name: 'Mid' }, { name: 'Newest' }] });
          EQ('B51-1 a marked default moves to the newest one in use', x.flat.address + '|' + x.flat.contact, 'Two, Dhaka|Newest');
          EQ('B51-2 a snapshot is shown only for its own customer', [oPtCu_({ CustID: 'C1', Address: 'now' }, { Party: '{"id":"C1","a":"then"}' }).Address, oPtCu_({ CustID: 'C2', Address: 'now' }, { Party: '{"id":"C1","a":"then"}' }).Address, oPtCu_({ CustID: 'C1', Address: 'now' }, {}).Address].join('|'), 'then|now|now');
          EQ('B51-3 an Attention text finds its contact', [oPtFind_([{ name: 'Karim', title: 'PM' }], 'Karim, PM').name, oPtFind_([{ name: 'Karim' }], 'Karim').name, oPtFind_([{ name: 'Kar' }], 'Karim')].join('|'), 'Karim|Karim|');
          var two = [{ name: 'Alice', title: 'Manager' }, { name: 'Alice', title: 'Buyer' }];
          EQ('B51-4 two contacts with one name: the whole label decides, the name alone picks neither', [oPtFind_(two, 'Alice, Buyer').title, oPtFind_(two, 'Alice')].join('|'), 'Buyer|');
          var db0 = { rows: function () { return []; }, hasTab: function () { return false; } }, ev = function (a) { return oQeEv_(db0, a == null ? { QuoteNo: 'x' } : { QuoteNo: 'x', Party: JSON.stringify({ id: 'C1', a: a, s: 'site' }) }); };
          EQ('B51-5 another picked address changes the edit version, the same one does not', [ev('One') === ev('One'), ev('One') !== ev('Two'), ev('One') !== ev(null)].join('|'), 'true|true|true');
          var mk = function (k) { var T = { Customers: [{ CustID: 'C1', ContactPerson: 'Beth', Phone: '222', Email: 'b@x.co', Address: 'Road' }], Sites: [], Quotes: [{ QuoteNo: 'q', CustID: 'C1', SiteID: '', Attention: 'Alex', Party: JSON.stringify({ id: 'C1', a: 'Road', c: 'Alex', p: '111', e: 'a@x.co', k: k }) }] };
            var o = oPtMake_({ rows: function (t) { return T[t] || []; } }, 'Proformas', { CustID: 'C1', QuoteNo: 'q' }); return [o.c, o.p, o.e].join(' '); };
          EQ('B51-6 a removed contact is not carried to a new document, typed Attention text is', [mk(1), mk(0)].join('|'), 'Beth 222 b@x.co|Alex 111 a@x.co');
          var T7 = { Customers: [{ CustID: 'C1', Address: 'Road', Phone: '222' }], Sites: [{ SiteID: 'S1', Address: 'Plot 9', SiteRep: 'Rep', SiteRepPhone: '333' }] };
          var pk = oPtPick_({ rows: function (t) { return T7[t] || []; } }, null, {}, 'C1', 'S1', '');
          EQ('B51-7 a quote pick keeps the site address, representative and phone', [pk.sid, pk.s, pk.sr, pk.sp].join('|'), 'S1|Plot 9|Rep|333');
          var T8 = { Customers: [{ CustID: 'C1', Address: 'Road', Phone: '222', Contacts: '' }], Sites: [], Quotes: [] }, D8 = { rows: function (t) { return T8[t] || []; } };
          var P8 = function (w) { return oPtPick_(D8, { CustID: 'C1', Attention: 'New', Party: JSON.stringify({ id: 'C1', a: 'Road', c: 'Old', p: '111', e: 'o@x.co', w: w }) }, {}, 'C1', '', 'New').p; };
          EQ('B51-8 a half-finished save does not keep the old phone; an upgrade-stamped quote keeps what it printed', [P8(1), P8(0)].join('|'), '222|111');
          var R9 = { QuoteNo: 'q9', CustID: 'C1', SiteID: '', Party: '' }, ls0 = OLK_.ls, wrote = 0;
          var D9 = { headers: function () { return ['Party']; }, rows: function (t) { return t === 'Quotes' ? [R9] : T8[t] || []; }, update: function () { wrote++; } };
          try { OLK_.ls = { getScriptLock: function () { return { waitLock: function () { R9.Party = JSON.stringify({ id: 'C1', a: 'newer', sid: '' }); }, releaseLock: function () {} }; } }; var s9 = OLK_.s; OLK_.s = 0; try { oPtStamp_(D9, 'Quote', 'q9'); } finally { OLK_.s = s9; } } finally { OLK_.ls = ls0; }
          EQ('B51-9 a stamp that waited for the lock leaves the newer save alone', wrote, 0);
        } catch (x) { eq('B51 block ran to the end (after ' + LAST + ')', String(x && x.stack || x), 'no error'); } })();
