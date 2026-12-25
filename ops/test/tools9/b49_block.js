        // ---- B49 (25 Dec, harness only): every login also signs in with a short name.
        (function () { var LAST = '', EQ = function (n) { LAST = n; return eq.apply(this, arguments); }, keep = OFFICE_ENV_; try {
          var e = oMemEnv_(); OFFICE_ENV_ = e;
          var T = function (fn) { try { fn(); return 'ok'; } catch (x) { return String(x.message).split('|').slice(0, 2).join('|'); } };
          var add = function (em, nm, d) { oSaveLogin_(e, { email: em, name: nm, depts: d, password: 'GoodPass1' }); };
          add('d1@t.com', 'Md. Mohosin Miah', oDir_()); add('d2@t.com', 'Mohammad Junait', oDir_()); add('d3@t.com', 'Jamal Uddin', oDir_()); add('d4@t.com', 'Md. Junaid', oDir_());
          add('y@t.com', 'Yard 1', { YW: 2 }); add('a@t.com', 'Accounts office', { AC: 2 });
          EQ('B49-1 short names come from the person name', ['d1', 'd2', 'd3', 'd4', 'y', 'a'].map(function (k) { return e.get('OL:' + k + '@t.com').user; }).join(','), 'mohosin,junait,jamal,junaid,yard1,accounts');
          var j = officeLogin(' Jamal ', 'GoodPass1', false);
          EQ('B49-2 the short name signs in (any case); the email still does', [j.user.email, officeLogin('d3@t.com', 'GoodPass1', false).user.email].join(), 'd3@t.com,d3@t.com');
          add('j2@t.com', 'Jamal Hossain', { PS: 2 });
          EQ('B49-3 a second Jamal gets jamal2, the first keeps jamal', [e.get('OL:j2@t.com').user, officeLogin('jamal', 'GoodPass1', false).user.email].join(), 'jamal2,d3@t.com');
          var i; for (i = 0; i < 5; i++) T(function () { officeLogin('junaid', 'wrong', false); });
          EQ('B49-4 five wrong tries by short name lock that login, by name and by email', [T(function () { officeLogin('junaid', 'GoodPass1', false); }).split('|')[0], T(function () { officeLogin('d4@t.com', 'GoodPass1', false); }).split('|')[0], T(function () { officeLogin('junait', 'GoodPass1', false); })].join(), 'LOCKED,LOCKED,ok');
          EQ('B49-5 unknown or malformed name is a plain BAD', [T(function () { officeLogin('nobody', 'GoodPass1', false); }).split('|')[0], T(function () { officeLogin('a b', 'GoodPass1', false); }).split('|')[0]].join(), 'BAD,BAD');
          var t = j.token, s = function (r) { return T(function () { officeUserSave(t, r); }); }, base = { email: 'y@t.com', name: 'Yard 1', depts: { YW: 2 } };
          var w = function (u) { var o = JSON.parse(JSON.stringify(base)); if (u !== undefined) o.user = u; return o; };
          EQ('B49-6 a Director can change it; taken or bad names are refused', [s(w('jamal')), s(w('No Good')), s(w('Yardman')), e.get('OL:y@t.com').user, s(w('')), s(w()), e.get('OL:y@t.com').user].join(), 'DUPUSER,BADINPUT|user,ok,yardman,ok,ok,yardman');
          var n = officeUserSave(t, { email: 'n@t.com', name: 'Site 1', depts: { PS: 2 }, isNew: true });
          EQ('B49-7 a new login is told its short name and signs in with it', [n.user, officeLogin('site1', n.password, false).user.email].join(), 'site1,n@t.com');
          EQ('B49-8 the list shows it', officeUsersList(t).rows.filter(function (r) { return r.email === 'y@t.com'; })[0].user, 'yardman');
        } catch (x) { eq('B49 block ran to the end (after ' + LAST + ')', String(x && x.stack || x), 'no error'); } finally { OFFICE_ENV_ = keep; } })();
