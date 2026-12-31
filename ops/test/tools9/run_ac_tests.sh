#!/bin/bash
# M3 tests (+ M2) live OUTSIDE production: inject W4g + M1 + M2 blocks into a temp copy of Office.gs, then run the harness.
# usage: tools7/run_m2_tests.sh <dir with the 16 sources> [expr] [tail] [head]   (run from the harness root)
set -e; T=$(mktemp -d ${TMPDIR:-/tmp}/m3t.XXXX); cp "${1:-..}"/*.gs "${1:-..}"/*.html "$T"/
printf '\nOB22_AUTO_ON_ = false; // harness: older tests count term rows after a save (tools9/b22_block.js turns auto-fill on)\nB24_ON_ = false; // harness: older tests read the sheet each time (tools9/b24_block.js turns the B24 caches on)\nOSG_SIGN_ = true; // harness: the D2 / CH sign-block tests test the block (kept in the code, off by the Batch 1 rule; tools9/doc_block.js tests it off)\n' >> "$T/CAE_Ops_Office.gs"
python3 - "$T/CAE_Ops_Office.gs" tools3/w4g_selftests_block.js tools6/m1_block.js tools7/m2_block.js tools7/m2_full.js tools9/ac1b_block.js tools7/m2_cr4.js tools8/m3_block.js tools8/m3_cr2.js tools8/m3_cr3_r15.js tools8/m3_cr4.js tools8/m3_cr5.js tools8/m3_cr6_r15.js tools8/m3_cr7.js tools8/m3_cr8.js tools8/m3_cr9.js tools8/m3_cr10.js tools8/m3_cr11_r15.js tools8/m3_cr12_r17.js tools8/m3_cr13_r15.js tools8/m3_cr14_r15.js tools8/m3_cr15.js tools8/m3_cr16.js tools8/m3_cr17.js tools8/m3_cr17b.js tools8/ch_old_on.js tools8/ch_block.js tools8/ch_c5.js tools8/ch_e3.js tools8/ch_e3b.js tools8/ch_e3c.js tools8/ch_e3d.js tools8/ch_e3e.js tools8/ch_f.js tools8/ch_f3.js tools8/ch_old_off.js tools8/ch_f5.js tools9/ac_block.js tools9/ar_block.js tools9/ar_cr_block.js tools9/doc_block.js tools9/b2_block.js tools9/b3_block.js tools9/b4_block.js tools9/b8_block.js tools9/b9_block.js tools9/b10_block.js tools9/b11_block.js tools9/b12_block.js tools9/b13_block.js tools9/b14_block.js tools9/b15_block.js tools9/b17_block.js tools9/b18_block.js tools9/b19_block.js tools9/b20_block.js tools9/b21_block.js tools9/b22_block.js tools9/b24_block.js tools9/b26_block.js tools9/b27_block.js tools9/b29_block.js tools9/d10_block.js tools9/b30_block.js tools9/b31_block.js tools9/b31pi_block.js tools9/b32_block.js tools9/b33_block.js tools9/b34_block.js tools9/b35_block.js tools9/b36_block.js tools9/b37_block.js tools9/b39_block.js tools9/b34cr_block.js tools9/b39cr_block.js tools9/b40_block.js tools9/b40cr_block.js tools9/b41_block.js tools9/b42_block.js tools9/b43_block.js tools9/b46_block.js tools9/b49_block.js tools9/b50_block.js tools9/b51_block.js tools9/b52_block.js tools9/b54_block.js << 'PY'
import sys; p=sys.argv[1]; s=open(p,encoding='utf-8').read(); k="      } finally { QF5_STUB_ = keepQ5; }"
assert s.count(k)==1; b=''.join(open(f,encoding='utf-8').read() for f in sys.argv[2:]); open(p,'w',encoding='utf-8').write(s.replace(k, b+k))
PY
python3 - "$T/CAE_Ops_Office.gs" <<'PY2'
import sys; p=sys.argv[1]; s=open(p,encoding='utf-8').read(); k="          var F7 = mk4(); OW4D_ON_ = false;"
assert s.count(k)==1
t="          var k9 = OW4D_TABS_; OW4D_TABS_ = ['Items', 'Customers']; var a9 = use(mk4(), true), c9 = use(mk4(), true), b9 = use(mk4(), false); a9.w4dX_ = ['Quotes']; var r9 = JSON.stringify(a9.rows('Quotes')) === JSON.stringify(b9.rows('Quotes')); c9.rows('Quotes'); OW4D_TABS_ = k9;\n          eq('O354b r35b a SheetDb with its own extra tabs reads them in the one batch (same rows as a tab read); without them not', [!!(a9.pl_ && a9.pl_.v.Quotes), r9, !!(c9.pl_ && c9.pl_.v.Quotes)].join('|'), 'true|true|false');\n"

open(p,'w',encoding='utf-8').write(s.replace(k,t+k))
PY2
python3 - "$T/CAE_Ops_Office.gs" tools9/b23_block.js <<'PY3'
import sys; p=sys.argv[1]; s=open(p,encoding='utf-8').read(); k="      } finally { OSG_DRV_ = keepDrv; OSG_PICK_ = keepPick; }"
assert s.count(k)==1; b=open(sys.argv[2],encoding='utf-8').read(); open(p,'w',encoding='utf-8').write(s.replace(k, b+k))
PY3
node h/h/run.js "$T" "${2:-selfTestSummary_()}" > "$T.out" 2>&1 || true
S=$(tail -${3:-2} "$T.out" | head -${4:-1}); echo "$S"
case "$S" in *" 0 failed"*|*"/ 0") rm -rf "$T" "$T.out";; *) echo "kept for the failure list: $T (output $T.out)";; esac
