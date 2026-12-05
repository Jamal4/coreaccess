    step('Y yard address never in signature (D10)', function () {
      var setK = function (k, v) { var r = find(db.rows('Settings'), 'Key', k); if (r) db.update('Settings', r, { Value: v }); else db.insert('Settings', { Key: k, Value: v }); };
      var getK = function (k) { var r = find(db.rows('Settings'), 'Key', k); return r ? r.Value : ''; };
      var o0 = getK('OfficeAddress'), y0 = getK('YardAddress'), OF = 'H/39, Block-E, Mohammadpur, Dhaka-1207', YD = 'Dag No. 2307, Gobindapur, Uttarkhan, Dhaka';
      try {
        setK('OfficeAddress', OF); setK('YardAddress', YD);
        var L = qf3Sig_(db).split('\n');
        eq('Y1 both set: office line unlabelled, no Yard line, yard text nowhere', [L.indexOf(OF) > 0, L.some(function (x) { return /^(Yard|Office): /.test(x); }), qf3Sig_(db).indexOf(YD)].join('|'), 'true|false|-1');
        var pj = qf3Signers_(db).filter(function (p) { return p.id === 'STF-J'; })[0], LP = qf3Sig_(db, pj).split('\n');
        eq('Y2 personal signature: office only, no yard', [LP[0], LP.indexOf(OF) > 0, LP.join('\n').indexOf(YD)].join('|'), 'Jamal Uddin|true|-1');
        var d = qf3Draft_(db, q1);
        eq('Y3 draft has no yard (company + personal)', [d.signature.indexOf(YD), d.sigs['STF-J'].indexOf(YD), d.signature.indexOf('\n' + OF) > 0].join('|'), '-1|-1|true');
        var n0 = sent.length; run('emailQuote', A(q1, { signAs: 'CO' }));
        eq('Y4 sent email body ends with the signature, no yard', [sent.length === n0 + 1, sent[sent.length - 1].b === A(q1).body + '\n\n' + qf3Sig_(db), sent[sent.length - 1].b.indexOf(YD)].join('|'), 'true|true|-1');
        setK('YardAddress', '');
        var L2 = qf3Sig_(db).split('\n');
        eq('Y5 no yard: office line unlabelled as before, no Yard line', [L2.indexOf(OF) > 0, L2.some(function (x) { return /^(Yard|Office): /.test(x); })].join('|'), 'true|false');
        setK('YardAddress', '   ');
        eq('Y6 blank-ish yard (spaces) = no yard', qf3Sig_(db).split('\n').some(function (x) { return /^Yard:|^Office: /.test(x); }), false);
        setK('OfficeAddress', ''); setK('YardAddress', YD);
        var L3 = qf3Sig_(db).split('\n');
        eq('Y7 yard only: no address line at all, no empty line', [L3.join('\n').indexOf(YD), L3.some(function (x) { return /^(Office|Yard)/.test(x) || x === ''; })].join('|'), '-1|false');
        setK('OfficeAddress', '  ' + OF + '  '); setK('YardAddress', ' ' + YD + ' ');
        var s8 = qf3Sig_(db), k8 = '\n' + OF, i8 = s8.indexOf(k8);
        eq('Y8 office trimmed, no yard', s8.indexOf(YD) < 0 && i8 > 0 && (s8.length === i8 + k8.length || s8.charAt(i8 + k8.length) === '\n'), true);
      } finally { setK('OfficeAddress', o0); setK('YardAddress', y0); }
      eq('Y9 settings restored', [getK('OfficeAddress') === o0, getK('YardAddress') === y0].join('|'), 'true|true');
    });
