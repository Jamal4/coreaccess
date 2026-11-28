        // ac1b (28 Nov): contract = job with a client order; challan-made job not listed; any quote (not Cancelled) can take the order; cancel
        (function () {
          var qB = mkQ('Sent'), jB = quoteToJob(db, qB); db.update('Quotes', QR(qB), { Status: 'Sent' }); // like a challan post: a job, no order
          var LB = officeContractList(tS), inL = LB.rows.some(function (r) { return r.job === jB; }), fB = LB.free.filter(function (x) { return x.no === qB; })[0];
          var mB = cMake(tS, { quote: qB, qv: fB.qv, kind: 'PO', no: 'PO-B', date: '', adv: '', pm: '' }), nB = db.rows('Jobs').filter(function (j) { return j.QuoteNo === qB; }).length;
          var qDr = mkQ(''), fDr = officeContractList(tS).free.filter(function (x) { return x.no === qDr; })[0], mDr = cMake(tS, { quote: qDr, qv: fDr.qv, kind: 'WO', no: '', date: '', adv: '', pm: '' });
          eq('AC1B-1 a job with no order is not a contract and its quote is in the picker; making the contract fills that job (no 2nd); a Draft quote can take an order -> Accepted',
            [inL, !!fB, mB.job === jB, nB, JR(jB).OrderKind, QR(qB).Status, QR(qDr).Status, officeContractList(tS).rows.some(function (r) { return r.job === mDr.job; })].join('|'), 'false|true|true|1|PO|Accepted|Accepted|true');
          var gB = officeContractGet(tS, jB), cx = function (o) { return err(function () { rc(); officeContractCancel(tS, Object.assign({ job: jB, ev: gB.ev, reason: 'client cancelled' }, o)); }); };
          var e1 = cx({ reason: '' }), e2 = cx({ ev: 1 }), e3 = err(function () { rc(); officeContractCancel(tV, { job: jB, ev: gB.ev, reason: 'x' }); });
          rc(); var r = officeContractCancel(tS, { job: jB, ev: gB.ev, reason: 'client cancelled' }), g2 = officeContractGet(tS, jB), fr = officeContractList(tS).free.some(function (x) { return x.no === qB; });
          eq('AC1B-2 cancel: reason needed, STALE, viewer refused; then Cancelled + read only, quote back to Sent and in the picker again, 2nd cancel refused',
            [e1, e2, e3, r.ok, JR(jB).Status, g2.can, QR(qB).Status, fr, err(function () { rc(); officeContractCancel(tS, { job: jB, ev: g2.ev, reason: 'again' }); })].join('|'), 'BADINPUT|reason|STALE|NOACCESS|true|Cancelled|false|Sent|true|CANCELLED');
        })();
