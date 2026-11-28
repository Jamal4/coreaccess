# AC2 Invoices + customer receipts (plan + state, 28 Nov 2026) — branch `ac2-invoices`

Rule: tick a box only when it's done and checked. A ticked item is **never redone or re-asked**. Next chat: read this file first and carry on from the first unticked box. (AC1 / B1 / B2 history is below, all done.)

## Paste prompt (next chat — cloud session)
`Token-saving mode. Read claude/ops/AC_PLAN.md (same file as ops/AC_PLAN.md in the repo) and carry on from the first unticked box. Repo: Jamal4/coreaccess branch ac2-invoices (add it with push access). Harness: cd ops/test && npm install && export TMPDIR=$HOME/tx && bash tools9/run_ac_tests.sh .. ; pages: node h/pg/<pg_ar|pg_ac|pg_m2|pg_ch|pg_f>.js .. (one at a time). Browser = Linux Chrome. Install on TEST via Claude in Chrome (see CH_PLAN.md "Apps Script editor tips"). Any test record made on TEST gets deleted (DB + Drive) at the end of the round. Ask me for any permission straight away.`

## Design (Claude's call, 28 Nov 22:10)
- Tiles **AC › Invoices** and **AC › Payments** go live → one screen *Accounts · Invoices & receipts*, tabs **Invoices / Receipts / Customers** (Invoices tile opens Invoices, Payments tile opens Receipts). See: AC 1+ / Director. Make / send an invoice, record / allocate a receipt, cheque cleared, Mushak-6.6 received: AC 2+. Cancel an invoice, cancel a receipt, cheque dishonoured: AC 3 / Director.
- Invoices come only from the existing engine (Code.gs untouched): **Hire** (monthly in advance, up to a date: `billJob_`, also the final account when off-hire), **Stage** (milestones: tick stages → reached + invoiced in one go: `reachMilestone` + `invoiceMilestones`), **From quote** (Sale / Service: `invoiceFromQuote`). Approved variations ride along (engine). Unused advance (paid PI) is set off automatically (engine).
- Retry-safe: `nonce` → the made invoice nos. cached; the engine never bills the same period / stage / quote twice anyway.
- Send = Draft → Sent (+ optional Mushak-6.3 no.). Cancel (reason) refused when money is allocated to it, or for a hire / final invoice that is not the job's latest (a gap would never be re-billed); a cancelled stage invoice puts its stages back to Reached.
- Receipts (MR): bank transfer / cheque / pay order only (no cash, engine rule). VDS deducted at source counts only once Mushak-6.6 is received. Allocation: tick documents (PI advance / invoice / debit note) or oldest first; money not allocated stays on the receipt (allocate later). Cheque = Pending → Cleared / Dishonoured (reverses). Cancel = reverses its allocations.
- Invoice PDF = existing `specInvoice` (Drive › PDF › Invoices › year). **Money receipt PDF** (new `specReceipt`, form CAE-AC-F05) for the customer.

## Tick list
- [ ] C1 server: `officeArList / officeInvGet / officeInvMake / officeInvSend / officeInvCancel / officeInvPdf / officeRcSave / officeRcAlloc / officeRcM66 / officeRcCheque / officeRcCancel / officeRcPdf` (Office.gs AC2 block) + `specReceipt` (PDF.gs) + tests `tools9/ar_block.js` (in run_ac_tests.sh)
- [ ] C2 screen (Office.html): tiles live, list (Invoices / Receipts / Customers), invoice view, make-invoice dialog, receipt form, receipt view, customer view + page tests `h/pg/pg_ar.js`
- [ ] C3 CodeRabbit review (local CLI) of the AC2 diff → findings reported to the user first, then fixed
- [ ] C4 TEST install (sha256 = repo) + live check as Director (hire invoice, stage invoice, receipt with VDS, cheque, PDFs opened for the user)
- [ ] C5 test-data cleanup on TEST (DB + Drive + Sequences)
- [ ] C6 go-live on the user's order (deploy main, then merge)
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
