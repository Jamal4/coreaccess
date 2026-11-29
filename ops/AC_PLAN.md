# START HERE (every chat)
1. **LOCKED** below = done, tested, live. Never rebuild, re-test, re-install, re-check or ask about it again. Only the user can unlock an item ("unlock X").
2. Do **only** the batch named in the user's prompt (section NEXT). Everything else in this file is history / reference.
3. Tick a box only when it is done and checked; when a batch goes live, move it into LOCKED in the same commit.

## LOCKED — done and live (29 Nov 2026 ~16:31 SGT)
- Main deployment `AKfycbzuf7yk…` = **Version 91** (description "MAIN Batch 6+7 go-live: quote/challan/track record PDF no blank tab + track record tables, ticks, status (d4a6617)"; rollback = Version 86). TEST deployment = V90 (same code). Editor 16 files = repo `d4a6617` (sha256 checked 29 Nov 16:30). Main URL opens as Director, Track record = two tables with column / row ticks ✔.
- `main` = merge of PR `b7-trtable` (carries B6). Branches `ac2-invoices`, `b3-track`, `b4-cash`, `b5-mrpdf`, `b6-pdftab`, `b7-trtable` are finished — don't use them.
- Live and locked: AC1 supplier bills & payments (PR #16) · AC1b contracts + challan item search (PR #18) · AC2 invoices + customer receipts (C1–C6) · Batch 1 CodeRabbit fixes F1–F13 + document rules + PDF / Print / Email / Cancel buttons · Batch 2 quote-line photos, item codes by class, panel trimmed · Batch 3 project track record (PR #20) · Batch 4 cash + VAT modes (PR #21) · Batch 5 money receipt / invoice / PI PDF = download + toast, extra tab closes itself (`docTab`, PR #22) · **Batch 6** quote / challan / track record PDF → `docTab` (no blank tab) · **Batch 7** track record = two tables (ours / partner), column ticks (`cae.trcols`), PDF tick per row (`cae.trskip`), partner switch (`cae.trpar`), PDF widths from text, status by itself (first posted delivery / last posted return; nothing delivered = Upcoming; partner Auto by years).
- Tests at lock: server 1624 / 0; pages pg_tr 29, pg_ar 38, pg_ac 29, pg_m2 30, pg_ch 33, pg_f 35, pg_w4g 79, pg_m3_r18 116. A later batch only re-runs these to prove it broke nothing.

## NEXT — Batch 8 and Batch 9 (user 29 Nov 16:21; separate chats, not combined)
Rules for both: build + test in the harness, one TEST install + one short live check, go-live only on the user's order. Change only what the batch names.

### Batch 8 — stock: raw materials, own production, repair (branch `b8-stock` from main)
User: "for stock we might buy raw materials to make ringlock / frame / formwork materials and use those raw materials for our own production which goes into inventory. We may also buy raw materials for an existing / upcoming order which we might supply. If supplied, it need not go into the inventory, since it is sent to the buyer as a sold item. Our own items might be damaged or lost on site, and we may repair them to newer sizes with some parts scrapped."
- **Raw material** item class (RM, e.g. MS pipe, plate, sheet) — bought on a supplier bill / PO, received into the yard as raw stock (qty + unit: m, kg, nos).
- **Production order** (fabrication, own stock): consume raw materials → make finished items (ringlock standard / ledger, frame, formwork…) that go into inventory; leftover / offcut back to raw, waste to scrap. Raw cost carried onto the made items.
- **Buy for an order** (supply / sale): raw or bought items linked to a quote / contract go straight out on the delivery as sold items — **no inventory in / out** (same idea as vendor rental: cost to the job, not to stock).
- **Damaged / lost on site**: returns already split good + damaged (existing rule); add **lost** (write-off, chargeable on rental jobs as before).
- **Repair to new sizes**: a damaged item → repair order → new item(s) of other sizes (e.g. damaged 3 m tube → 2 m tube) + scrap part written off; stock moves out of Damaged / In repair into the new codes. Reuse the existing damage → repair state, don't rebuild it.
- Ask the user at the start only what the tools can't decide: raw-material units they buy in (kg / m / nos) and whether scrap is sold (scrap sale income) or just written off.

### Batch 8 state (29 Nov, r45b on `b8-stock`) — tick a box only when done and checked
User answers (16:40): units = a separate dropdown (kg / tonne / nos / m …), item list separate; **scrap is sold** (scrap sale income).
- [x] B8-a server (Office.gs Batch 8 section, Sets.gs `chPostVendor_` Sale, UI.gs Unit list): item classes **RM Raw material** + **SCR Scrap**; units + nos, tonne, ft, sheet, length, bundle (default list; live Lists › Unit gets the missing ones on first workshop use). Tabs made on first use (`oB8Setup_`): **StockIns** (GRN), **Productions** + **ProdLines**, **ScrapSales**, Conversions.Nonce; location **LOC-PROD** (Workshop, not stock); item **SCR-0001 MS scrap (steel)** kg; series CAE/GRN/, CAE/PRD/, CAE/SS/, PRL-. `officeWsList / officeStockIn (+Cancel) / officeProdSave (+Cancel) / officeRepairSave (+Cancel) / officeScrapSale (+Cancel)`; durable nonce on every row (retry = same record).
  - GRN: bought unit converted (kg ↔ tonne; kg → m / nos by Items.WeightKg), Supplier → yard, optional supplier / bill / price (money logins). Production: inputs yard → LOC-PROD, made items → yard (offcut = a raw item under Made), scrap kg → LOC-SCRAP; raw cost (GRN / production unit costs, else AvgCost / ReplacementCost) carried onto made items by weight (all weighed) else by qty. Repair = existing Conversion engine (Damage.Outcome Repaired / Cut / Scrapped) + scrap kg. Scrap sale: LOC-SCRAP → Sold, kg × rate, Cash / Bank transfer / Cheque. Lost on site: unchanged (returns Good / Damaged / Lost, chargeable on rental — already live).
  - **Bought for an order**: Sale challan › Material source "Bought for this order (not our stock)" (MatSource Vendor on a Sale): Supplier → Sold, no stock moves, vehicle optional, supplier optional, not in vendor rent payable; cost = the supplier bill linked to the job (AC1).
- [x] B8-b screen: Stock › **Workshop** (Receive raw material · Production order · Repair · Scrap sale; list with filters; view + cancel with reason, head only; scrap sale cancel = YW 3 / AC 3 / Director). Rights: YW 2+ receive / produce / repair; scrap sale YW 3, AC 2+, Director; prices only to money logins.
- Tests r45b: server **1636 / 0** (`tools9/b8_block.js` B8-1…7b), **pg_b8 18** (new), pg_tr 29, pg_ar 38, pg_ac 29, pg_m2 30, pg_ch 33, pg_f 35, pg_w4g 79, pg_m3_r18 116 (B2P1 + B2-4 expect the 2 new classes).
- [ ] B8-c TEST install + one live check.
- [ ] B8-d go-live (user order).

Paste prompt: `Token-saving mode. Read claude/ops/AC_PLAN.md (= ops/AC_PLAN.md in the repo): obey START HERE, do Batch 8 only. Repo: Jamal4/coreaccess, make branch b8-stock from main (add it with push access). Harness: cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh .. ; pages: node h/pg/<pg_tr|pg_ar|pg_ac|pg_m2|pg_ch|pg_f|pg_w4g|pg_m3_r18>.js .. (one at a time). TEST install via Claude in Chrome (open each file by a real click, check the open model index before executeEdits). Ask me for any permission straight away.`

### Batch 9 — scaffold type per project + type thumbnails (branch `b9-sctype` from main)
User: "our scaffold type for a project should be ringlock scaffold / tubular scaffold / frame scaffold / aluminium scaffold. Use the catalog photos as thumbnails in line to identify them."
- New field **Scaffold type** (dropdown: Ringlock scaffold · Tubular scaffold · Frame scaffold · Aluminium scaffold) on the project (site / quote / contract — one place, shown where the project is listed: contracts, track record, challans picker).
- Inline thumbnail next to the type (small, ~24–36 px) wherever the type shows. Pictures (in the repo, don't ask):
  - Ringlock → `ops/test/image29.png` (ringlock bay, = Drive Quote pictures file `1Q69KL8FzC3Buq64WlATvW4GUOKwL9Otj`); `img/eq-ringlock.webp` is a node close-up, use only if the bay picture can't be used.
  - Tubular → **`img/eq-tubular.webp`** (user photo 29 Nov 16:21, saved in this commit).
  - Frame → `img/items/FR-H-17.webp` (frame catalog photo).
  - Aluminium → `img/eq-mobile-tower.webp` (aluminium mobile tower).
- Thumbnails as small embedded images (no Drive call per row).
Paste prompt: `Token-saving mode. Read claude/ops/AC_PLAN.md (= ops/AC_PLAN.md in the repo): obey START HERE, do Batch 9 only. Repo: Jamal4/coreaccess, make branch b9-sctype from main (add it with push access). Harness: cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh .. ; pages: node h/pg/<pg_tr|pg_ar|pg_ac|pg_m2|pg_ch|pg_f|pg_w4g|pg_m3_r18>.js .. (one at a time). TEST install via Claude in Chrome (open each file by a real click, check the open model index before executeEdits). Ask me for any permission straight away.`

## Batch history below.
- Batch 6 (r43 `e92f2a1`, TEST V87) + Batch 7 (r44c `d4a6617`, TEST V90): see LOCKED; full tick lists in git history of this file (commit 39e046d).
### Batch 5 state (29 Nov, r42b `e62dfb2`) — money receipt PDF blank tab
- Cause (live TEST, 29 Nov 15:05): **PDF** = the tab opened in the click goes to Drive `uc?export=download`; the file **does** download (3 copies in ~/Downloads), but a download never loads a page, so the tab stays `about:blank`. Print (= the Drive view) was fine. The app may not write into that tab (Apps Script sandbox: r42 tried, the write is refused on live).
- [x] B5-a fix (Office.html only, `arPdf` → `docTab`): money receipt / invoice / PI **PDF** = download, toast "The PDF is downloading — find it in your Downloads.", the extra tab is closed 10 s later (`DOC_DL_CLOSE`); Print unchanged. Tests: pg_ar **38** (B5a–b fail on main), server 1624 / 0, pg_tr 11, pg_ac 29, pg_m2 30, pg_ch 31, pg_f 35, pg_w4g 77, pg_m3_r18 116.
- [x] B5-b TEST install: editor 16 files sha256 = repo `e62dfb2` after save + reload, TEST deployment **Version 85** (main still V83). Live: MR/001 › Money receipt PDF → file downloaded, extra tab closed by itself ✔ (no record made).
- [x] B5-c go-live (29 Nov ~15:28, user order): editor 16 files sha256 = repo `e62dfb2`; main deployment → **Version 86** (rollback = V83); main URL opens as Director ✔; PR #22 merged. See LOCKED.
- Not fixed (same download hand-off, other screens — user said fix only the receipt): **quote PDF** (`quotePdf`), **challan PDF** (`chPdf`) and the **track record PDF** still leave a blank tab after downloading. One-line change each to `docTab` when the user asks.
Paste prompt (go-live chat): `Token-saving mode. Read claude/ops/AC_PLAN.md (= ops/AC_PLAN.md in the repo): obey START HERE, do Batch 5 go-live only (B5-c). Repo: Jamal4/coreaccess branch b5-mrpdf (add it with push access). Main deployment AKfycbzuf7yk… → new version of the editor (= e62dfb2, check sha256 of all 16 first), then PR b5-mrpdf → main and merge. Ask me for any permission straight away.`

Old paste prompt (Batch 3):
Paste prompt:
`Token-saving mode. Read claude/ops/AC_PLAN.md (= ops/AC_PLAN.md in the repo): obey START HERE, do Batch 3 only. Ask me for the Edipro partner project list first. Repo: Jamal4/coreaccess branch b3-track (add it with push access). Harness: cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh .. ; pages: node h/pg/<pg_ar|pg_ac|pg_m2|pg_ch|pg_f|pg_w4g|pg_m3_r18>.js .. (one at a time). TEST install via Claude in Chrome (open each file by a real click, check the open model index before executeEdits). Ask me for any permission straight away.`

# NEXT: modular build plan (user 28 Nov 23:17) — read this first

## How to build (token-saving, strict)
- One **batch** per chat = several modules. Build + test **in the harness only** (server runner + page tests). No clicking through the live app.
- Per batch: **one** TEST install (editor JS paste + sha256, no screenshots unless something fails), **one** short live check (a single server call or one screenshot per new screen), cleanup only if a record was made. No test customers / quotes made by hand through the UI.
- Never ask for missing images or items: item / equipment pictures are in the repo (`img/eq-*.webp`, `ops/test/image29.png`) and on Drive (Items.PicID, Drive › Core Access Ops › Quote pictures). Use them.
- Go-live (deploy main, then merge) only on the user's order, once per batch.

## Batch 1 (next chat) — CodeRabbit AC2 fixes + document rules (one round, one TEST install)
CodeRabbit run 28 Nov 23:20 (17 "major", `cr_ac2.txt`). Triage done — fix the **F** items, no re-review needed for **R** items:
- F1 `pg_ar.js`: exit code 1 when any check fails (`process.exitCode`).
- F2 `specReceipt`: a cancelled / dishonoured receipt prints "No active allocations", never "On account".
- F3 receipts + invoice make: nonce kept **durably** (Payments.Nonce / Invoices.Nonce column, looked up before any write; cache only speeds it up) → a lost cache never makes a 2nd MR / invoice.
- F4 `officeRcCancel`: always `refreshDoc` every document the receipt ever touched (positive allocations), even when nothing is left to reverse (resumable).
- F5 `oArPdf_`: when a linked PDF's fingerprint is known and no longer matches, a view login gets NOPDF ("Accounts must remake it"), not the stale copy.
- F6 `officeInvMake` hire: a failure after the 1st period → retry returns **all** invoices of that job made by this nonce (record `{job, from InvNo}` in the durable op), not only the new one.
- F7 `arRc` form: auto amount = ticked total − VDS when 6.6 ticked; auto amount cleared when the last document is unticked (a typed amount is kept).
- F8 `oArRcDo_`: if `allocatePayment` throws after inserting rows, re-read allocations: rows there → refresh docs, no ALLOC warning.
- F9 `officeInvCancel` (stage invoice): reset the stages **before** marking the invoice Cancelled; a retry on a Cancelled invoice finishes leftover `Invoiced` stages with that InvNo.
- F10 `oArPdf_`: track "link write started" (as `oChPdf_` `wr`); only bin the new files when the write surely did not happen.
- F11 `oArPdf_`: under the script lock also check the new file is alive (`oAlive_`) and not older than the linked one (`oPdfNewer_`) before linking (two renders at once).
- F12 `arInvView`: draw header, money, version (ev) and buttons from `officeInvGet`'s `r.inv`, not the cached list row.
- F13 check + fix if real: a vendor-only rental job after a full vendor return — can it reach its Final invoice (hireEndDay needs off-hire notice or status Off-hire)? If not, the vendor return posts the same job-status change as an own-stock return.
- R1 vendor units on already-issued hire invoices: none exist (live Invoices tab was empty before AC2) → write the cutoff in this plan, no code.
- R2 `pg_ar.js` harness path: `ops/test/h/h/run.js` exists → refuted.
- R3 credit note vs invoice balance: engine and picker both ignore CN today (same balance) → handle when the credit-note module is built.
Each F gets one harness test that fails on r37c and passes on the fix (no separate sabotage runs).

Then, same round — **document rules** (user 23:17):
- All documents (quote, PI, invoice, money receipt, challan, notes, PO): computer-generated, **no signature required** → drop signature / stamp / name blocks, print one line "Computer-generated document — no signature required". Fix the invoice page-2 spill. Bank details from Settings (user fills BankName / BankBranch / BankAccountNo / BankRoutingNo).
- Every document in the office screens: **PDF (save / download), Print, Email, Cancel** (Cancel with a reason where the record allows it).

### Batch 1 state (29 Nov, r38) — tick a box only when done and checked
- [x] B1-a F1–F12 fixed, F13 checked = **refuted** (a vendor-only job after a full vendor return + full off-hire notice reaches its hire end exactly as own stock: job → Off-hire, nothing more billed; a Final prints only when something is left to adjust). R1 cutoff: no vendor units on issued hire invoices (live Invoices tab empty before AC2). Tests: `tools9/ar_cr_block.js` CR-F2…F13 (each fails on r37c `c6cf6e9`, passes on r38), pg_ar AR2f (F12) + AR4a2 (F7); pg_ar exits 1 on a failure (F1).
  New columns (auto, `oArSetup_`): **Invoices.Nonce, Payments.Nonce**. Durable make op = Script Property `OARI:<nonce>` {job, kind, had} while the engine runs, deleted once the rows carry the nonce.
- [x] B1-b document rules: every PDF (quote, PI, invoice, money receipt, challan, notes, PO) prints **no signature / stamp / name block of ours** + last line "Computer-generated document — no signature required." (`oSgApply_`, `OSG_SIGN_ = false`; the D2 sign code is kept, its tests run with it on). The other side's boxes stay (quote client acceptance, challan driver / receiver). Invoice page-2 spill: gone with the sign block (≈110 pt). Bank details already come from Settings › BankName / BankBranch / BankAccountNo / BankRoutingNo (**user fills them**).
- [x] B1-c office screens: **PDF** (download) · **Print** (opens the PDF) · **Email** · **Cancel** on quote (new `officeQuoteCancel`, reason; refused with a live contract / Accepted), advance PI (contract view: PDF / Print / Email, new `officePiPdf`; cancel = with the contract), invoice, money receipt, challan (cancel existed). `officeDocEmail(token, what, no, {to, cc, note})` (Invoice / Receipt / PI / Challan; to blank = customer email on file; Draft invoice → Sent; 30 a day per login shared with quote emails). No office screen yet for notes / PO (nothing to add there).
- Tests r38: server **1604 / 0** (`tools9/doc_block.js` DOC-1…3 added), pg_ar **36**, pg_ac 29, pg_m2 30, pg_ch 31, pg_f 35, pg_w4g 76, pg_m3_r18 113 (pg_w4d P28 fails on r37c too — superseded by pg_w4g).
- [x] B1-d TEST install (29 Nov ~12:05 SGT): editor 16 files sha256 = repo `8ffc199` after save + reload, TEST deployment **Version 74** (main still V71). Live check as Director: quote CAE/Q/2026/015 view shows PDF · Print · Email to client · Cancel quote ✔ (nothing saved → no cleanup).
- [x] B1-e go-live (29 Nov ~12:40, user order): with Batch 2, see LOCKED

## Batch 2 — items + quotes + panel (one round)
- **Item photos in quotes only**: inline thumbnail of the item's catalog photo on each quote line (quote screen + quote PDF). Nowhere else.
- **Item codes auto-generated** by class at registration (CON- consumable, STL- steel, ALU- aluminium, RL- ringlock …; dropdown class; prefix + next no.; existing codes kept).
- **Trim the panel**: remove overkill tiles / tabs (SOON placeholders such as Enquiries, Tenders, Site inspections / handover, Job look-up, Feed, duplicate entry points). List removals in one line, then remove.

### Batch 2 state (29 Nov, r39 `58e306a`) — tick a box only when done and checked
- [x] B2-a item photos on quote lines only: quote PDF = the item's photo (Drive preview ~220 px, else the original) at the start of each line's Description cell (grid `pics` / `picCol`, every quote type; the old "Component pictures" gallery is gone); quote view + quote form = 36 px thumbnail per line (`officeItemThumbs(token, codes)`, quote access, max 60 codes, cached 6 h per PicID). A changed item photo still marks open quote PDFs old (OST_PRINT_).
- [x] B2-b item codes by class: New item dialog = **Class** list (RL Ringlock · CL Cuplock · TC Tube & coupler · STL Steel · ALU Aluminium · BD Board / plank · CON Consumable · SV Service · OT Other) → code = prefix + next free 4-digit no. (RL-0001; RL-STD-20 etc. kept and not counted), made inside the stock lock; nonce → a retry returns the same item (cache 6 h). Server still takes a typed code (sheet / tests).
- [x] B2-c panel trimmed (removed): Enquiries, Tenders, Site inspections / handover, Job look-up, Fabrication / cutting / repair, Equipment inspection, Suppliers (= Supplier bills › Suppliers), Hire-in, Feed, Staff & training, Safety, NCR, Complaints, Internal audit; **Invoices + Customer receipts → one tile "Invoices & receipts"** (Receipts = its tab). Kept SOON: Jobs, Purchase orders / RFQ, Receivables & job P/L, Settings.
- Tests r39: server **1608 / 0** (`tools9/b2_block.js` B2-1…4; CH-84 now checks the inline photos), pg_ar 36, pg_ac 29, pg_m2 30, pg_ch 31, pg_f 35, pg_w4g **77** (P76 thumbnails), pg_m3_r18 **116** (B2P1–3 class dialog).
- [x] B2-d TEST install (29 Nov ~12:33 SGT): editor 16 files sha256 = repo `58e306a` after reload, TEST deployment **Version 75** (main still V71). Live check as Director: Home shows the trimmed panel ✔ (nothing saved → no cleanup). Editor tip: open a file by a **real click** and check `monaco.editor.getModels().indexOf(getEditors()[0].getModel())` before `executeEdits` (a JS click on the file list may not switch the open file).
- [x] B2-e go-live (29 Nov ~12:40, user order): main = **Version 75**, PR #19 merged, see LOCKED

## Batch 3 — project track record (one round)
- Auto TrackRecord table when a project is secured (contract): client, project / site, scope, start / end **year** (first delivery / last return challan), status Ongoing / Completed (auto), amount optional (show / hide). Plus strategic-partner (Edipro group) projects. One PDF to share. **Ask the user for the partner's project list at the start of this batch.**

### Batch 3 state (29 Nov, r40) — tick a box only when done and checked
- [x] B3-a server: tab **TrackRecord** (auto, `oTrSetup_` on the first save: TRID, Src Own / Partner, JobNo, Partner, Client, Project, Scope, StartYear, EndYear, Status, Amount, Currency, Hide, Removed, Notes, MadeBy, UpdatedAt). Own rows = **live from contracts** (`oCtLive_` jobs, no sync code; contract / challan code untouched): start year = first posted delivery (else order date), end year = last posted return (else last delivery) once Completed; status auto = job Off-hire / Closed / Completed or a Sale with a posted delivery; scope = quote subject (else "<type> scaffolding"); amount = contract value. A TrackRecord Own row only holds typed overrides (blank = auto) + Hide; "Back to auto" = Removed. Partner rows (Edipro E&C / Edipro Services / Pro25 / Edipro group), any currency. `officeTrackList / officeTrackSave / officeTrackDel / officeTrackPdf` (see SC 1+, edit SC 2+, amounts = money logins). PDF `Track` (PDF › Track record, "CAE Track Record <date>", no doc-control code, our section + partner section, amounts / partners optional, hidden rows left out).
- [x] B3-b screen: tile **SC › Track record** (chips All / Ours / Partner / Hidden, edit dialog with auto values as placeholders, "Partner project", "PDF to share" with Show amounts / Include partner).
- r40b–g (live check, 29 Nov): + **Sector** column, status **Upcoming**, years up to now + 10 (user list: 2027–2030), partner list Edipro E&C / Edipro Services / **Pro25 Services** / Edipro group; foreign currency grouped in thousands (SGD 7,000,000; Tk keeps lakh); PDF column widths + one-line headings + record no. `TR-<date>` → **one page** with 14 rows.
- Tests r40g `0710908`: server **1618 / 0** (B3-1…4c), pg_tr **11**, pg_ar 36, pg_ac 29, pg_m2 30, pg_ch 31, pg_f 35, pg_w4g 77, pg_m3_r18 116.
- [x] B3-c partner list (user 13:12): 13 Edipro rows in DB tab TrackRecord (TR-0001 via the screen, TR-0002…13 appended to the sheet). Readings to confirm by the user: truncated names expanded (Cape East Singapore, Multi Scaff Engineering, Wahloon Engineering, SMCC Singapore, YKK AP Singapore, Takenaka Singapore, One Raffles Place, Google / Amazon / Facebook Data Centre, Commercial office); "Exxon Mobile" → ExxonMobil; all amounts SGD. SGA end = 2025 (user 13:44).
- [x] B3-d TEST install: editor 16 files sha256 = repo `0710908` after reload, TEST deployment **Version 80** (main still V75). Live: Track record tile + list (AG MELCO J/003 auto + 13 partner) ✔, PDF with amounts `CAE Track Record 2026-11-29.pdf` (PDF › Track record) = 1 page ✔, opened for the user. Nothing to clean up (the partner rows are real data).
- [x] B3-f (user 14:01) project name = a name, never the client ref / quote no.: a site Project that looks like a code (EMH000921/1, CAE/Q/…) → the site location (AG MELCO = Aftab Nagar), the code cut from the scope ("Scaffold work"); r40h `8b8f745`, B3-1b; TEST V81.
- [x] B3-e go-live (29 Nov ~14:10, user order): main = **Version 81**, PR #20 merged (`4c5236f`), see LOCKED. Main URL checked as Director: Track record list ✔.

## Batch 4 — cash contract without VAT (user 29 Nov 13:44) — **unlocks AC2 receipts (user's words: "allow the system to accept cash")**
User: "aziz pipe is our first contract in cash transaction without vat. allow the system to accept cash". Aziz = job CAE/J/2026/001 (CUST-0001, quote Q/001, Awaiting order, no WO, no challan; not a contract since ac1b, so not in the track record yet).
- Payment terms per contract/quote: **Cash** allowed (receipts AC2: method Cash for customer receipts; engine `NO_CASH_` rule + money receipt line + quote terms 4.2 "We do not accept cash" must follow the contract's terms, not a global ban).
- **No VAT** per quote / contract (VATPct 0 → quote, PI, invoice show no VAT / Mushak-6.3 lines; VDS not applicable).
- Aziz J/001 recorded as a contract (order kind for a cash deal without paper) → shows in Contracts + Track record.
- Ask the user at the start: cash for every customer or only per contract? Cash receipt limit (if any)? Does "without VAT" mean VAT-exempt or VAT included in the price?
Paste prompt: `Token-saving mode. Read claude/ops/AC_PLAN.md (= ops/AC_PLAN.md in the repo): obey START HERE, do Batch 4 only (AC2 receipts unlocked for cash). Repo: Jamal4/coreaccess branch b4-cash (add it with push access). Harness: cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh .. ; pages: node h/pg/<pg_tr|pg_ar|pg_ac|pg_m2|pg_ch|pg_f|pg_w4g|pg_m3_r18>.js .. (one at a time). TEST install via Claude in Chrome (open each file by a real click, check the open model index before executeEdits). Ask me for any permission straight away.`
### Batch 4 state (29 Nov, r41b `2dbe06f`) — tick a box only when done and checked
User answers (14:11): cash allowed for every customer, **no limit**; VAT optional for every quote / contract (on top / included / none).
- [x] B4-a engine: customer receipts take **Cash** (`PAY_IN_METHODS`; expenses / claims / sheet panel stay no-cash); VAT modes: `Quotes.VATIncl` / `Invoices.VATIncl` = Yes → prices include VAT (`vatOf_` / `grossOf_`: VAT = price × r / (1 + r), total = price), VATPct 0 = no VAT; sheet formulas Quotes / Invoices VAT + Total follow VATIncl (`OPT_COLS_`: blank while the column is missing); `makeInvoice_` stamps VATIncl from the job's quote; AT / AIT on the price net of VAT. `Quotes.CashOK` = Yes → printed terms accept cash.
- [x] B4-b screens: quote editor box 3 = **VAT** (+ VAT on top / VAT included / No VAT) + **Cash accepted**; contract make + edit dialogs = same two (money logins; written on the quote; VAT change refused once a PI or invoice exists = VATLOCK); order kind **Verbal / cash deal (no paper)**; contract view shows "VAT · payment"; quote / invoice views show included / none; receipt form: Cash, ref needed only for cheque / pay order. Columns VATIncl / CashOK made on first use (`oB4Col_`), quote formulas refilled when VAT included is set.
- [x] B4-c PDFs: quote ("Prices include VAT @ 15%" / "No VAT is charged", sums "Price incl. VAT · of which VAT" or "VAT Not applicable", QF4 total + note, terms 4.2 cash + 4.5/4.6 VAT clause follow the quote), PI, invoice (no-VAT: no Mushak-6.3 / 6.6 lines), debit note, money receipt (cash: "Received in cash…"; no "we do not accept cash" line).
- Tests r41b: server **1624 / 0** (`tools9/b4_block.js` B4-1…5; AC-10a, AR-9a, AR-16b, Code A11 updated for cash), pg_tr 11, pg_ar 36, pg_ac 29, pg_m2 30, pg_ch 31, pg_f 35, pg_w4g 77, pg_m3_r18 116.
- [x] B4-d TEST install (29 Nov ~14:43 SGT): editor 16 files sha256 = repo `2dbe06f` after save + reload, TEST deployment **Version 82** (main still V81).
- [x] B4-e Aziz (real data, user 14:50): quote CAE/Q/2026/001 lines set in the DB (user): QL-00001 = Ringlock scaffold — subcontract (lump sum) 1 lot × Tk 1,43,000 one-off; **QL-00033** = Frame scaffold — rental 1 lot × Tk 30,000 / month (Sequences QL → 33); total Tk 1,73,000, no VAT. Contract **CAE/J/2026/001** made on TEST: Verbal, no VAT, cash accepted, advance 0 % (old PI CAE/PI/2026/001 Tk 87,000 stays). Cash receipt **CAE/MR/2026/001** Tk 80,000 on PI/001 (Tk 7,000 left on the PI), money receipt PDF checked + opened. Not test data: nothing to clean up.
- Finding (not fixed, existing): "Money receipt PDF" opened a blank tab on TEST while the PDF was made in Drive (PDF › Receipts); check the popup URL hand-off in the next batch.
- [x] B4-f go-live (29 Nov ~15:00, user order): editor 16 files sha256 = repo `2dbe06f`; main deployment → **Version 83** (rollback = V81); main URL opens as Director ✔; PR #21 merged (`c2ead89`). See LOCKED.

Paste prompt (go-live chat): `Token-saving mode. Read claude/ops/AC_PLAN.md (= ops/AC_PLAN.md in the repo): obey START HERE, do Batch 4 go-live only (B4-f). Repo: Jamal4/coreaccess branch b4-cash (add it with push access). Main deployment AKfycbzuf7yk… → new version of the editor (= 2dbe06f, check sha256 of all 16 first), then PR b4-cash → main and merge. Ask me for any permission straight away.`

## Rule
Everything above (fixes and features) goes into the next chat(s), built cheaply as above.

# AC2 Invoices + customer receipts (plan + state, 28 Nov 2026) — branch `ac2-invoices`

Rule: tick a box only when it's done and checked. A ticked item is **never redone or re-asked**. Next chat: read this file first and carry on from the first unticked box. (AC1 / B1 / B2 history is below, all done.)

## Paste prompt (next chat — cloud session)
`Token-saving mode. Read claude/ops/AC_PLAN.md (same file as ops/AC_PLAN.md in the repo) and carry on from the first unticked box. Repo: Jamal4/coreaccess branch ac2-invoices (add it with push access). Harness: cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh .. ; pages: node h/pg/<pg_ar|pg_ac|pg_m2|pg_ch|pg_f>.js .. (one at a time). CodeRabbit: `coderabbit auth login --api-key <key from the user>` then `cd ~/coreaccess && coderabbit review --base-commit 7b1d4cc --plain` (CLI installed by `curl -fsSL https://cli.coderabbit.ai/install.sh | sh`). Browser = Linux Chrome. Install on TEST via Claude in Chrome (see CH_PLAN.md "Apps Script editor tips"). Any test record made on TEST gets deleted (DB + Drive) at the end of the round. Ask me for any permission straight away.`

## Design (Claude's call, 28 Nov 22:10)
- Tiles **AC › Invoices** and **AC › Payments** go live → one screen *Accounts · Invoices & receipts*, tabs **Invoices / Receipts / Customers** (Invoices tile opens Invoices, Payments tile opens Receipts). See: AC 1+ / Director. Make / send an invoice, record / allocate a receipt, cheque cleared, Mushak-6.6 received: AC 2+. Cancel an invoice, cancel a receipt, cheque dishonoured: AC 3 / Director.
- Invoices come only from the existing engine (Code.gs untouched): **Hire** (monthly in advance, up to a date: `billJob_`, also the final account when off-hire), **Stage** (milestones: tick stages → reached + invoiced in one go: `reachMilestone` + `invoiceMilestones`), **From quote** (Sale / Service: `invoiceFromQuote`). Approved variations ride along (engine). Unused advance (paid PI) is set off automatically (engine).
- Retry-safe: `nonce` → the made invoice nos. cached; the engine never bills the same period / stage / quote twice anyway.
- Send = Draft → Sent (+ optional Mushak-6.3 no.). Cancel (reason) refused when money is allocated to it, or for a hire / final invoice that is not the job's latest (a gap would never be re-billed); a cancelled stage invoice puts its stages back to Reached.
- Receipts (MR): bank transfer / cheque / pay order only (no cash, engine rule). VDS deducted at source counts only once Mushak-6.6 is received. Allocation: tick documents (PI advance / invoice / debit note) or oldest first; money not allocated stays on the receipt (allocate later). Cheque = Pending → Cleared / Dishonoured (reverses). Cancel = reverses its allocations.
- Invoice PDF = existing `specInvoice` (Drive › PDF › Invoices › year). **Money receipt PDF** (new `specReceipt`, form CAE-AC-F05) for the customer.

## Tick list
- [x] C1 server (r37 `dca6597`): `officeArList / officeInvGet / officeInvMake / officeInvSend / officeInvCancel / officeInvPdf / officeRcSave / officeRcAlloc / officeRcM66 / officeRcCheque / officeRcCancel / officeRcPdf` + `specReceipt` (PDF.gs, folder PDF › Receipts › year, form CAE-AC-F05 added to the register by `oArSetup_`, D1 seed list unchanged) + **vendor-rental items billed to the client** (Sets.gs: `CH_BILL_V_` while `billJob_` runs; stock / return checks unchanged). Tests `tools9/ar_block.js` AR-1…16 → server **1586 / 0**.
- [x] C2 screen (r37b `0f4dbe1`): tiles Invoices + Customer receipts live → *Accounts · Invoices & receipts*. Page test `h/pg/pg_ar.js` **31/31**; pg_ac 29, pg_f 35, pg_m2 30, pg_ch 31, pg_w4g 76, pg_m3_r18 113 unchanged.
- [x] C4 TEST install + live check (28 Nov 22:35–22:50 SGT): editor 16 files sha256 = repo `0f4dbe1`, TEST deployment **Version 72**. As Director: TEST customer CUST-0010 + site, rental quote Q/016, vendor-rental delivery DC/001 (new vendor SUP-0004) → Post made J/004, no stock moves ✔; **Make invoice (hire) → INV/001 = 10 × Tk 90 + VAT = Tk 1,035 from the vendor items** ✔; invoice PDF ✔ (opened); cheque receipt MR/001 Tk 900 + VDS 135 (no 6.6) → invoice Part paid ✔; Mushak-6.6 received → Apply Tk 135 → invoice paid ✔; cheque cleared ✔; money receipt PDF ✔ (opened). Make-invoice / receipt calls take ~15–25 s on live (write-bound, like pay-save).
  r37c installed too: editor 16 files sha256 = repo `2655b28`, **TEST = Version 73** (main still V71).
  Findings fixed in r37c: money receipt said "subject to realisation" after the cheque cleared → only while Pending; `oArPdf_` wrote a 2nd "PDF" log line as the script owner → removed (makePdf logs it).
  Findings NOT in AC2 code (existing invoice spec, report to user): bank details print "[to fill in Settings]" (Settings › BankName / BankBranch / BankAccountNo / BankRoutingNo empty); invoice signature block has no name / signature (specInvoice → `ourSig_(db, '')`); the "digitally generated" line spills onto a nearly empty page 2.
- [x] C5 test-data cleanup (28 Nov ~22:55): DB rows deleted — Customers CUST-0010, Sites SITE-0013, Locations LOC-S0014, Suppliers SUP-0004, Quotes Q/016 + QL-00033, Challans DC/001 + CL-000001, Jobs J/004, Invoices INV/001 + IL-00001, Payments MR/001, Allocations AL-00001–2, 18 Log lines; Sequences reset (Q 15, J 3, DC 0, INV 0, MR 0, CUST 9, SITE 12, SUP 3, LOC 13, QL 32, CL 0, IL 0, AL 0). Drive: job folder CAE-J-2026-004 (+ DC PDF / Doc), INV + MR PDFs and Docs → bin (7 items). Kept: DocRegister CAE-AC-F05 + its history line, empty PDF › Receipts › 2026 folder.
- [x] C3 (superseded) CodeRabbit ran 28 Nov 23:20 (`cr_ac2.txt`), its findings fixed in Batch 1 (F1–F13). Old note: CodeRabbit review (local CLI, user asked) of `7b1d4cc..HEAD` → report findings to the user first, then fix → re-test → TEST re-install if code changed. **Blocked: the CLI needs a CodeRabbit API key from the user** (browser login can't call back to the cloud box). Fallback: user runs on Pop!_OS, in the local clone of Jamal4/coreaccess: `git fetch && git checkout ac2-invoices && cr review --base-commit 7b1d4cc --plain`, then pastes the output here.
- [x] C6 go-live (29 Nov ~12:40): with Batch 1 + 2, main V75, PR #19 merged
- [ ] Later: credit notes from the office; damage → debit note button; Receivables & job P/L screen; invoice email to client.

# AC1 Supplier bills & payments (plan + state, 28 Nov 2026)

Rule: tick a box only when it's done and checked. A ticked item is **never redone or re-asked**. Next chat: read this file first and carry on from the first unticked box.

## Paste prompt (next chat — cloud session)
`Token-saving mode. Read claude/ops/AC_PLAN.md (same file as ops/AC_PLAN.md in the repo) and carry on from the first unticked box. Repo: Jamal4/coreaccess branch ac2-invoices (add it with push access). Harness: cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh .. ; pages: node h/pg/<pg_ac|pg_f|pg_ch|pg_w4g|pg_m3_r18>.js .. (one at a time). Browser = Linux Chrome; I keep its window in front. Install on TEST via Claude in Chrome (Apps Script editor, sha256 checked; see CH_PLAN.md "Apps Script editor tips"). Any test record made on TEST gets deleted (DB + Drive) at the end of the round. Ask me for any permission straight away.`

## User rules this module follows (28 Nov)
- Vendor's DO / invoice come from them: **no** receipt or other document from us; Accounts records the vendor invoice for payment, invoice / DO no. optional, linked to our quote / job / PO.
- Vendor materials never touch our inventory (M8 F5).
- A **cash payment to a supplier needs no invoice / PO** → *Direct payment*: makes its own paid bill line (job P/L + payables stay right).
- 20:07 user: **don't print the material source / delivery-from on the challan**; keep it in the DB (and office screens).

## What was built (branch `ac1-bills`, merged into main via PR #16; live on main V68)
- `r35` 55e0137 · `r35b` 7559941 · `r35c` 17a6b00 · `r35d` e93ab54 (= TEST **V68**, all 16 editor files sha256 = repo).
- Office tile **AC › Supplier bills & payments** (PR staff see it too). See: AC / PR 1+. Bill: AC or PR 2+. Pay: AC 2+. Cancel a payment: AC 3 / Director.
- `officeAcList / officeBillSave / officeBillCancel / officePaySave / officePayCancel` (Office.gs). Retry-safe (`nonce` → cache record before any row; a retry finishes the same PV / bill, never a second).
- Bills new columns (auto, `oAcSetup_`): DONo, QuoteNo, Notes, MadeBy, CancelReason, PayID. Payments: MadeBy, CancelReason. Lists: PayMethod + **Cash**, ChequeStatus + **Cancelled**, BillStatus + **Cancelled** (done on TEST/live DB 28 Nov 20:22 — shared DB).
- Code.gs: `PAY_OUT_METHODS` (cash only for payments out), `payVoid_` (Cancelled = Dishonoured = counts as nothing), `billsToJob_` in `quoteToJob` (a quote's bills move onto its job), dishonour refused on a void payment. Reports: cash flow skips cancelled payments.
- PDF.gs: client challan copy prints **no From / To / material source / vendor DO**; tick = "Return from site".
- Speed (r35b): AC tabs read in the one W4d batch (`db.w4dX_`). Measured TEST: officeAcList 5.7–8.1 s → **1.5–2.4 s**; officePaySave 11.4 → 7.9 s; back to list = no reload.
- Tests: server **1533 / 0** (`tools9/run_ac_tests.sh` = CH runner + `tools9/ac_block.js` AC-1…14 + O354b injected), pages pg_ac **29**, pg_f **35**, pg_ch 28, pg_w4g 76, pg_m3_r18 113.
- Drive folder `1Gl46…` holds the 5 changed sources (r35d); older copies in the bin.

## Tick list
- [x] A1 server + Code.gs / Reports.gs / PDF.gs changes, tests (r35)
- [x] A2 screen (list: Bills / Payments / Suppliers, bill view, payment view, vendor view with vendor-rental challans, record bill, pay against bills / direct, cancel dialogs)
- [x] A3 TEST install + live check as Director (28 Nov 20:20–20:55): bill + New vendor + job link ✔, cash part-payment PV/001 ✔, direct cash PV/002 → own paid bill ✔, cancel PV/001 → bill owed again ✔, challan Draft PDF with vendor rental shows no From / vendor / DO ✔ (opened for the user). Findings fixed: r35b speed, r35c cancelled-payment view, r35d challan hint wording.
- [x] A4 test-data cleanup: Bills ×2, Payments ×2, Allocations ×3, Suppliers SUP-0004, Challans DC/001 + line, 9 Log lines deleted; Sequences reset (DC/001, PV/001, BILL-00001, AL-00001, CL-000001, SUP-0004); DC-001 PDF + Doc → Drive bin.
- [x] A5 go-live (28 Nov ~21:00, user order "both: deploy, then merge"): main deployment `AKfycbzuf7yk…` V64 → **Version 68** (description "MAIN AC1 go-live…"; rollback = Version 64). Main URL opens as Director, Supplier bills & payments tile live, Tk 0 owed ✔. PR **#16** merged into `main` (merge `ed06928`).
- [x] B1 (28 Nov 21:10, user): contracts fix, branch `ac1b-contracts` 048f017 = TEST **V69** (16 files sha256 = repo). Contract = a job with a client order (OrderKind / PO-WO no.); a job a challan made from a quote is **not** a contract (Aziz J/001 + Adrian J/002 had no order → gone from the list, rows kept). New-contract picker: searchable, every quote not Cancelled without a live contract (Draft too); a quote that already has a job gets the order on that job (no 2nd job); quote → Accepted. **Cancel contract** (reason; refused if a challan is Posted, an invoice is open or advance paid): unpaid PIs cancelled, job Cancelled (read only, listed), quote back to Sent. Challan code untouched. Tests: server 1535/0 (`tools9/ac1b_block.js`), pg_m2 30/30. No test record made.
- [x] B1b (28 Nov 21:40, user): challan line item = **search by name** (ledger / standard / tube / ringlock …, any word order; category shown beside when set), not by code. Own suggestion list (no datalist); a typed code = "No item matches". r36 `1e699cf` (Office.gs: `cat` in challan items) + r36b `1dca108` (Office.html) = TEST **V71** (16 files sha256 = repo). Tests: server 1535/0, pg_ch **31** (CHP4a–c), pg_f 35, pg_ac 29, pg_m2 30. Live TEST check: "ledger" lists Ringlock ledger 0.73 … 3.07 m, pick + qty shows stock line ✔ (nothing saved). ~/Downloads checked: no temp repos.
- [x] B2 go-live (28 Nov ~22:05, user "both: deploy, then merge"): editor 16 files sha256 = repo `34fc2d8`; main deployment `AKfycbzuf7yk…` V68 → **Version 71** (description "MAIN AC1b go-live…"; rollback = Version 68). Main URL opens as Director, Contracts tile = new screen (0 contracts, "New contract from quote") ✔. PR **#18** merged into `main` (merge `08a8022`).
- [ ] Later (not built): outgoing cheque "cleared" button; Suppliers tile (PR) edit / deactivate vendor; pay-save speed (7.9 s, write-bound); Receivables & job P/L screen; next module = AC Invoices + customer receipts.
