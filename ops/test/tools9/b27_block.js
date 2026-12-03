        // ---- Batch 27 (3 Dec, harness only): B27-1 one rules table (officeMe / officeLogin), B27-2 hints switch per login, B27-3 wiring
        (function () { var J = JSON.stringify;
          var E = function (f) { try { f(); return 'ok'; } catch (e) { return String(e && e.message || e).split('|').slice(0, 2).join('|'); } };
          var t7 = add('b27a@t.com', { AC: 2 }), t7b = add('b27b@t.com', { SC: 1 });
          var me = officeMe(t7), R = OGD_RULES_, ks = Object.keys(R);
          eq('B27-1a officeMe: the rules table (code -> why + what to do first, both words) and hints on by default; officeLogin gives the same',
            [J(me.gd) === J(R), me.hints, ks.length >= 20, ks.every(function (k) { return Array.isArray(R[k]) && R[k].length === 2 && R[k].every(function (t) { return typeof t === 'string' && t.length > 3; }); }),
              ['LV', 'DIR', 'MONEY', 'CANCELLED', 'QLOCKED', 'NOPDF', 'NEEDPO', 'NEEDPOST', 'NOTOWED', 'NA'].every(function (k) { return !!R[k]; })].join('|'), 'true|true|true|true|true');
          eq('B27-1b the words fill their arguments; an unknown code = NA', [oGdTxt_('LV', ['Accounts', 2, 'Staff']), oGdTxt_('ZZZ', ['x']).indexOf('Not possible') === 0].join('|'),
            'Your login needs Accounts level 2 (Staff) — Ask a Director to raise it (HR & Admin › Users)|true');
          var o1 = officeGdSet(t7, false), m1 = officeMe(t7), m1b = officeMe(t7b), o2 = officeGdSet(t7, true), m2 = officeMe(t7);
          eq('B27-2 hints switch: off for this login only (another login keeps them), on again; bad value refused; no sign-in refused',
            [o1.hints, m1.hints, m1b.hints, o2.hints, m2.hints, E(function () { officeGdSet(t7, 'no'); }), E(function () { officeGdSet('x', false); })].join('|'), 'false|false|true|true|true|BADINPUT|hints|NOSESSION');
          eq('B27-3 officeGdSet on the web list (gate first, O73); no list call changed', [OFFICE_WEB_API_.indexOf('officeGdSet') >= 0, B24_RC_.indexOf('officeGdSet') < 0].join('|'), 'true|true');
        })();
