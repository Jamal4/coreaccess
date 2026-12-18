# Method — every build batch
Repo **Jamal4/coreaccess** (add with push access). Branch `bNN-<name>` from main. Sources = 16 files (ops/*.gs + ops/Office.html). Tests stay in the harness (ops/test), never in the production scripts. Harness temp dir: `export TMPDIR=$(mktemp -d /tmp/hXXXX)` (the Cowork VM's /sessions disk can be full).

## Harness
`cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh ..` → print only the summary line (B33: server 1892 / 0; latest block tools9/b33_block.js; B32 tools9/b32_block.js 1849; B31 PI block tools9/b31pi_block.js). A failure hides the summary (the script prints one line): then run `node h/h/run.js <left-over m3t.* dir> "selfTestSummary_()"` (~90 s) to see every failure.
Pages, one at a time: `node h/pg/<name>.js ..` (last line = `page-x n/n`) — counts at B34 (+ pg_b37 7): pg_b37 7 · pg_b42 7 · pg_b34 8 · pg_b33 14 · pg_b32 23 · pg_b31 19 · pg_b30 11 · pg_d10 9 · pg_b27 19 · pg_b26b 24 · pg_b26a 19 · pg_b25 17 · pg_b24 6 · pg_b23 6 · pg_b22 9 · pg_b21 11 · pg_b20 12 · pg_b19 17 · pg_b18 16 · pg_b17 18 · pg_b15 8 · pg_b14 10 · pg_b13 11 · pg_b12 15 · pg_b11 10 · pg_b10 20 · pg_b9 13 · pg_b8 18 · pg_tr 29 · pg_ar 38 · pg_ac 30 · pg_m2 30 · pg_ch 33 · pg_f 35 · pg_w4g 79 (P2 fixed at B42) · pg_m3_r18 116.
A new batch adds `tools9/bNN_block.js` (server, listed in run_ac_tests.sh; B42: tools9/b42_block.js, server 2085 / 0) + `h/pg/pg_bNN.js` (page) and adds them to this list. New server calls go on `OFFICE_WEB_API_` (pg_b11 P0 checks; first statement `officeGate_(token, …)` — use `officeGate_(token, null)` for "any signed-in login") and must start with `officeGate_(token, …)` (self-test O73). The harness runs with `B24_ON_ = false` (b24_block turns it on). Page tests reach read-only lists through `officeB24` (the proxy sees `officeB24`, inner name = args[1]).

## TEST install (Claude in Chrome)
Apps Script project `1aZ5DH6Gr_FgcMUP1gM2vMHJ9Qfq1FLbgIUzY5vrXJE3vDQnXNPwMhfTS`. In the editor tab (javascript_tool): fetch `https://raw.githubusercontent.com/Jamal4/coreaccess/<sha>/ops/<file>` (works), sha256 per Monaco model, map models to files by the old commit's sha256, `pushEditOperations` on the changed models only; click into the editor + Ctrl+S, wait for the cloud icon (can take ~30 s), reload, sha256 all 16 = repo. Close the "signed in as" popup with OK.
Manage deployments: check the row names (MAIN … / TEST …) before Edit — they swap places; Version must say **New version**; description `TEST - rNN BNN: … (<sha>)`.
TEST web app: `…/macros/s/AKfycbxCJqJWFmxhP6j1RFhEmZTq7CZevSumUSfYDBpklD2H2PT3FcajW2kAa_Eds8sV9IcXMQ/exec` — needs the user's app login (Claude can't type passwords; never sign out). After a deployment reload the web app. Wait ~10 s after load; don't click the Google notice bar early (it opens "Learn more"). The app is a sandboxed iframe: screenshots + clicks only. Home: chip **AC** (≈575, 242) filters the Accounts tiles (row 1 y≈400: 340 / 550 / 760 / 965 / 1170; row 2 y≈575), Home button ≈(288, 178) — in a 1512 × 800 window with the notice bar.
**Server time per call**: Apps Script › Executions (read with javascript_tool: innerText lines with "Web app"); clicking a row shows its console lines (`B24 hit / run … stored / bump …`). No timing code in the scripts.

## Go-live (start of the next chat, on the user's order)
**Version count (B42): before every New version, open Project history › trash icon ("Delete versions") and read the real count ("This project has N versions"; the version NUMBER, e.g. V186, is not the count). Apps Script allows 200 existing versions: if N is above 150, delete down to the last 16 (never the versions MAIN / TEST use, never the rollback version) in that dialog (tick the boxes, Delete), recount, and write the remaining count in the batch file.**
Editor 16 files sha256 = branch head → main deployment `AKfycbzuf7yk…` → New version, description `MAIN Batch NN go-live: … (<sha>)`, rollback = previous main version → PR bNN → main, merge → README LOCKED line + batch file LIVE.

## Records
TEST and main share **one DB** (`OFFICE_DB_ID_` in CAE_Ops_Office.gs). Prefer no saves. Any record made for a check = "TEST …", deleted (DB + Drive) in the same chat, Sequences reset. After **any DB edit outside the app** (Sheets connector, script editor), run Web app menu › **Speed cache: clear** (or `menuB24Reset` in the editor: open file CAE_Ops_Office.gs first, then pick it in the function list and Run; the Log shows `B24 bump *`) — hand edits in the sheet clear their tab by themselves.

## Environment notes (11 Dec)
The device VM's /sessions disk can be 100% full: make the harness temp dir under /tmp (`mktemp -d /tmp/hXXXX`), not $HOME. `tools9/run_ac_tests.sh` ~160 s: start it in the foreground with timeout 175000. Failure list: `timeout 170 node h/h/run.js <kept m3t dir> "selfTestSummary_()" > f.out` (~95 s), then `grep -a ^FAIL f.out` (a background process is killed when the call ends). B35 block: tools9/b35_block.js (server 1949 / 0 at B35). Not in the official page list and not run: pg_m2s, pg_w4d, pg_dbg, pg_ch_r19/r21, pg_m1, pg_m3, pg_m3_r15/r16.

## Token rules
**Build everything, then test once** (user, 9 Dec): write ALL of the batch first (server, page, harness blocks, docs), then run the full harness once; read every failure from that run, fix them all together, rerun once. No test run after each small change, no edit-test-edit-test loop. Only a failing run is rerun, and only after all its failures are fixed.
Read only README + the batch file + this. Print only test summary lines. Screenshots only when something fails or a screen must be checked (scale ≤ 0.4; a `scroll` action returns a full image — use the AC chip / keys instead). Report before / after as one short table.

## Clean-up tools (B32 chat)
DB rows: Sheets connector `update_spreadsheet` + `deleteDimension` per tab (read the rows first, bottom-up per tab, then re-read to verify), `update_values` for Sequences `LastNo` (reset to the value before the run; keep the RF-2026 row at 0 and the empty Refunds tab). Drive PDFs: the Drive connector refuses to trash files the app made (`canTrash` false) — use Chrome: open the folder, select the one file, right-click › Move to bin. Keep the Log lines (audit trail). Local git in the device VM: fetch over `https://github.com/Jamal4/coreaccess.git` (ssh is not reachable there); deleting `.git/*.lock` needs the delete permission.

## Runner (10 Dec)
`tools9/run_ac_tests.sh` keeps the injected `m3t.*` dir and its full output (`<dir>.out`) when the summary shows failures; a clean run deletes both. Failure list: `grep -a "^FAIL" <dir>.out`.

## Push route and Apps Script tips (10 Dec)
Device VM cannot push (no ssh to GitHub): stage a git bundle from the device, `add_repo` (push) in the cloud container, clone/fetch the bundle there, push and use `gh api` REST for PRs / merge (GraphQL unavailable). Apps Script: Manage deployments rows can swap order — check the name before editing; description field: click, ctrl+a, type, verify by zoom. Clickjacking guard / any framing change: test the real frame structure on the TEST deployment first, never on MAIN.
