        // ---- B50 (25 Dec, harness only): split addresses + country, several contacts.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }; try {
          var F = function (fn) { try { fn(); return 'ok'; } catch (x) { return String(x.message).split('|').slice(0, 2).join('|'); } };
          var A = function (o) { var a = { country: 'Bangladesh' }; Object.keys(o).forEach(function (k) { a[k] = o[k]; }); return a; };
          EQ('B50-1 a Dhaka address prints as one line, thana not repeated, Bangladesh not printed', oB50Line_(A({ flat: 'Level 4', house: 'House 12', road: 'Road 5', block: 'Block C', area: 'Banani', thana: 'Banani', district: 'Dhaka', postcode: '1213' })), 'Level 4, House 12, Road 5, Block C, Banani, Dhaka 1213');
          EQ('B50-2 another country is printed', oB50Line_(A({ house: '10 Anson Road', district: 'Singapore', postcode: '079903', country: 'Singapore' })), '10 Anson Road, Singapore 079903, Singapore');
          var x = oB50In_({ addresses: [A({}), A({ area: 'Banani', district: 'Dhaka' }), A({ area: 'Tongi', district: 'Gazipur', main: true, old: true })], contacts: [{ name: 'Gone', mobile: '01700000000', main: true, left: true }, { name: 'New', title: 'PM', mobile: '+880 1811-000000', email: 'n@x.com' }, {}] });
          EQ('B50-3 blank cards dropped; an old address or a left contact is never the main one', [x.a.length, x.c.length, x.flat.address, x.flat.contact, x.flat.designation, x.flat.phone, x.flat.email].join('|'), '2|2|Banani, Dhaka|New|PM|+880 1811-000000|n@x.com');
          EQ('B50-4 Bangladesh needs area + district, elsewhere a city; bad mobile / email refused', [F(function () { oB50In_({ addresses: [A({ road: 'Road 5' })] }); }), F(function () { oB50In_({ addresses: [A({ road: 'x', country: 'India' })] }); }), F(function () { oB50In_({ contacts: [{ mobile: 'abc' }] }); }), F(function () { oB50In_({ contacts: [{ email: '=1@x.com' }] }); }), F(function () { oB50In_({ addresses: [A({ extra: 'Ghorashal' })] }); })].join(), 'BADINPUT|area and district,BADINPUT|city,BADINPUT|mobile,BADINPUT|email,ok');
          EQ('B50-5 a form without lists is left as before', [oB50In_({ name: 'a' }), oB50In_(null)].join(), ',');
          var old = oB50View_({ Address: 'Gulshan, Dhaka', ContactPerson: 'Karim', Designation: 'MD', Phone: '01711', Email: 'k@x.com' }, 'Customers');
          EQ('B50-6 a record from before B50 opens with its line and contact, and saves back unchanged', JSON.stringify(oB50In_(old).flat), JSON.stringify({ address: 'Gulshan, Dhaka', contact: 'Karim', designation: 'MD', phone: '01711', email: 'k@x.com' }));
          var row = { Address: 'New line', ContactPerson: 'Karim', Phone: '01999', Email: '', AddrList: JSON.stringify(x.a), ContactList: JSON.stringify([{ name: 'Karim', mobile: '01711', main: true }]) };
          var v = oB50View_(row, 'Customers');
          EQ('B50-7 a column changed elsewhere wins over the stored list', [oB50In_(v).flat.address, oB50In_(v).flat.phone, v.contacts.length, v.addresses.length].join('|'), 'New line|01999|1|3');
          EQ('B50-8 a site shows one address', oB50View_({ Address: 'New line', SiteRep: '', SiteRepPhone: '', AddrList: JSON.stringify(x.a) }, 'Sites').addresses.length, 1);
        } catch (x) { eq('B50 block ran to the end (after ' + LAST + ')', String(x && x.stack || x), 'no error'); } })();
