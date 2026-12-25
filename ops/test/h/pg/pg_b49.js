// B49 page check: the sign-in box takes a short name. Usage: node h/pg/pg_b49.js <ops dir>
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(process.argv[2] || '..', 'Office.html'), 'utf8');
let ok = 0, all = 0; const t = (n, c) => { all++; if (c) ok++; else console.log('FAIL', n); };
const re = new RegExp(h.match(/if\(!\/(\^\(\[\^\\s@\]\+@.*?)\/i\.test\(e\)\)/)[1], 'i');
t('short names and emails pass', ['jamal', 'Junait', 'yard1', 'a@b.co'].every(x => re.test(x)));
t('junk refused', ['', 'a b', '1abc', 'x@', 'j'].every(x => !re.test(x)));
t('box is text, not email', /id="em" type="text"/.test(h));
t('dialog sends the short name', /staff:staffId,user:user,isNew:isNew/.test(h) && /id="fu"/.test(h));
console.log('page-b49 ' + ok + '/' + all);
