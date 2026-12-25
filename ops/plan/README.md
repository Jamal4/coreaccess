# Ops plan — START HERE (every chat)
1. Read **only** this file + the one batch file the prompt names (+ METHOD.md when the batch builds code). **Never `project_read` claude/ops/AC_PLAN.md** — it is the archive (B1–B23, AC1/AC2, manual M0–M19). If one fact is truly needed from it, use `project_search` with a narrow query.
2. **LOCKED** = done, tested, live. Never rebuild, re-test, re-install, re-check or ask about it. Only the user can unlock an item ("unlock X").
3. Do only the batch the prompt names. Tick a box only when done and checked. At go-live: add one line to LOCKED here and mark the batch file LIVE, same commit.
4. Repo mirror: `ops/plan/` in Jamal4/coreaccess holds the same files (project: `claude/ops/plan/`) — keep both equal at each commit.

## LOCKED (short — details in the archive)
- **B50 split addresses, country, several contacts LIVE 25 Dec 2026**: main deployment = **V199** (`246db45`; rollback V197). Customers, sites and vendors. Harness 2110 / 0, pg_b50 7/7. Versions kept: 195–199.
- **B49 sign in with a short name LIVE 25 Dec 2026**: main deployment = **V197** (`a98f9ae`; rollback V195). Every login signs in with a short name or email; passwords unchanged; a Director edits the name in Users & access (Junait's comes out as `junait1`, from his login name). Harness 2102 / 0, pg_b49 4/4.
- B46: Size column on all item lists, names carry no size (V194, 23 Dec 2026).
- App complete 30 Nov 2026 (B1–B23 + AC1 / AC2; final CodeRabbit run: no findings). Manual docs M0–M19 published (Index https://claude.ai/artifact/3SDRboEARDWTYPV6Lmf3BG).
- Live: main deployment `AKfycbzuf7yk…` = **V162** (B31–B34 go-live V161 `bb61de1` + dialog button "Next" `3c87e0e`, 10 Dec 2026; rollback V157 = the version before B31–B34). Repo main = PR #63–#66 merged in order. Speed cache cleared after install.
- **Banner go-live LIVE 10 Dec 2026**: main deployment = **V166** (banner-only `ae5bdda`; `/office/` page on the site via PR #68/#69). Rollback V162. Staff link = https://www.coreaccesseng.com/office/ (no Google bar). Incident: V163 guard locked everyone out (rolled back at once, fixed, tested on TEST first, then V166).
- **B36 daily / weekly rental units LIVE 15 Dec 2026**: main deployment = **V169** (`9d45c3f`; rollback V167). Quote editor units "… / day" and "… / week" (Billing Daily / Weekly); aluminium and tower sets fill a generic name, no fixed size. Daily / Weekly lines are never auto-billed (neither one-off nor hire billing) — invoice them by hand with free invoice lines (not bound to the quoted qty / months). Server 1953 / 0. TEST V168.
- **B37 editable Size on aluminium / tower set lines LIVE 15 Dec 2026**: main deployment = **V172** (`d07bb2a`, B37b; rollback V171; B37 was V171 `3778421`). New text column QuoteLines.SizeText (added on the first typed size); Size box editable on aluminium / tower set lines only; a picked tower starts empty; editor, quote / contract view and PDF show it. B36 rules kept (Daily / Weekly never auto-billed). B37b: generic set name keeps single / double width. TEST = V172. Repo main = PR #74.
- **B42 feet units LIVE 18 Dec 2026**: main deployment = **V189** (`efa1ee2`; rollback V186; PR #82). ft, sq ft, cu ft added to every unit list (quote lines, contracts, challans, invoices, PDFs, item / Size lists); no DB edit. Server 2085 / 0, pg_b42 7 / 7, CodeRabbit runs 1–2 handled (run 2: 0 findings). Versions kept: 11 of 200 (nothing to clean).
- **B41 billed timesheet entries editable until payment LIVE 17 Dec 2026**: main deployment = **V186** (`e541c5c` = B41 `b609915` + B41b CodeRabbit fixes; rollback V183 = B41 as first live; TEST V185). Billed entries stay editable while the invoice is unpaid (Draft / Sent): the invoice lines, total and PDF follow; locked once money / a credit note is on it or it is cancelled. Timesheet PDF ends with the usual Subtotal / VAT / Total block (no total row in the table). B40 CodeRabbit round 2 (3 findings) fixed. Local CodeRabbit on B41 (4 runs: 8 + 3 + 1 findings fixed, run 4 = 0 findings) went live as B41b on 18 Dec 2026, 19:00 (V186; PR #80, main `20fb141`): validate-before-write on billed-entry edits, Months in the hand-correction check, cancelled-invoice recovery, panel-PDF bump, `makeInvoice_` extra allow-list, follow-ups (recalculation + PDF) also run when the lines already match. Known limit: a retry after a failed header write does not restore the Rev + 1 / AfterSent mark. Server 2068 / 0. No real-sheet TEST check was run (no Manpower job exists; harness only). Version cleanup: keep last 5.
- **B40 Timesheets (Manpower / Subcontract billed from entered lines) LIVE 17 Dec 2026**: main deployment = **V181** (`1192b42`; rollback V178). Tile Timesheets; bill from entries into a Draft Service invoice; cancelling the invoice opens the entries; Timesheet PDF; no invoice from the quote for these types. CodeRabbit rounds 1–2 fixed (round 2 not re-reviewed: review limit). `menuB24Reset` run. Repo main = PR #78 merged (`a32d694`). Server 2044 / 0, pg_b40 15 / 15. Version count 181 / 200 — clean old versions soon.
- **B39 Manpower supply + Subcontract (manpower only) quote types LIVE 17 Dec 2026**: main deployment = **V178** (`c850f1c`; rollback V175). `officeManpowerSetup` (up to date) + `menuB24Reset` run. Repo main = PR #77 merged (`5f3398f`). Server 2003 / 0, pg_b39 12 / 12. Quotes checked on TEST by the user (both types fine); terms covered by b39_block; billing is B40 (timesheets, not yet live — Manpower / Subcontract quotes are not auto-invoiced).
- **B38 Alu mobile tower single / double width LIVE 15 Dec 2026**: main deployment = **V175** (`edabc4d`; rollback V172). Picker offers only AT-TWR-S "Alu mobile tower, single width" and AT-TWR-D "…, double width" (AT-TWR-6 set Inactive; old quotes keep it); Size prefilled "2.0 mL x 0.75 mW x 6.0 mH" / "2.0 mL x 1.35 mW x 6.0 mH" and editable (height 3–11 m is a hint only). Page only, server unchanged; pg_b37 9. TEST = V174. Speed cache cleared after the item edit.
- **B35 "Sent" = a PDF exists LIVE 10 Dec 2026**: main deployment = **V167** (`3baf953`; rollback V166). Draft = saved, no PDF; Sent = its PDF exists (quote, PI, invoice, PO, RFQ, notes; challan unchanged — posting decides). Old data upgraded: 4 quotes (CAE/Q/2026/010, 011, 015, 017) Draft → Sent; live records untouched. Speed cache cleared. Repo main = PR #70 (b35-banner-plan) merged, `3f177d2`.
- Do not touch (user, live records): CAE/J/2026/001, CAE/PI/2026/001, CAE/INV/2026/001 (and CAE/PO/2026/001 Robi). Any record made for a check = "TEST …", deleted in the same chat.
- B24 speed core LIVE 2 Dec 2026 (V132; speed cache cleared after go-live). Server 1756 / 0.
- B25 searchable dropdowns LIVE 2 Dec 2026 (V134, `51f0de5`; no server change). pg_b25 17.
- B26a tables (Sales / Projects / Yard / Workshop + paging, server search, list PDF / export) LIVE 3 Dec 2026 (V136, `3c4223c`). Server 1773 / 0, pg_b26a 19.
- B26b tables (Accounts / Procurement / HR) LIVE 3 Dec 2026 (V138, `31c3edd`). Server 1773 / 0, pg_b26b 24.
- B27 guidance in the app (scaffold type only in the quote, greyed buttons with why, step strips, after-save next step, empty-list how-to, hints off per login) LIVE 3 Dec 2026 (V142, `ec291d8`). Server 1777 / 0, pg_b27 19.
- B29 bug fixes (debit-note PDF prints stored rates, depreciation month as text, expenses PDF fits A4) LIVE 4 Dec 2026 (V144, `17270c5`). Server 1780 / 0 (b29_block).
- B30 shared Size list (mm) + generic item names (data upgrade done on the shared DB: 38 renamed, 25 unused deleted) LIVE 5 Dec 2026 (V152, `10756a8`; CodeRabbit 6 fixed). Server 1790 / 0, pg_b30 11.
- Tests at lock: server **1737 / 0**; page tests and counts in METHOD.md.
- Standing rules (user): every PDF saved to Drive, opened from Drive, never downloaded; print pure black; every cancel / undo / write-off asked twice; PDFs in PDF › <type> › <year>, challans in the job's Challans folder; Docs API is off (Google-managed Cloud project) — don't plan on it; CAE/PO/2026/001 Robi — don't touch; change only what the batch names.

## Queue — item 15, speed + usability round (user 2 Dec 20:34–20:42)
| Batch | File | State |
|---|---|---|
| B24 speed core | B24.md | **LIVE** V132 (`be9d521`) |
| B25 searchable dropdowns | B25.md | **LIVE** V134 (`51f0de5`) |
| B26a tables: Sales / Projects / Yard / Workshop (+ paging, server search) | B26.md | **LIVE** V136 (`3c4223c`) |
| B26b tables: Accounts / Procurement / HR | B26.md | **LIVE** V138 (`31c3edd`) |
| B27 guidance in the app (+ scaffold type out of lists) | B27.md | **LIVE** V142 (`ec291d8`) |
| B28 manual retake + screenshots to come + CodeRabbit | B28.md | in progress — retake M0–M19 done; TEST chain shot + cleaned (chat 5, 43 shots in ops/plan/b28_shots); **paused** — user: no more screenshots for now; next instruction after B29 |
| B29 bug fixes (debit-note PDF rate, depreciation month, expenses PDF width) | B29.md | **LIVE** V144 (`17270c5`) |
| B30 generic item names + shared Size list (mm) | B30.md | **LIVE** V152 (`10756a8`) |
| B31 PI + contract correction (Correct PI, Revise PI, Correct order) | B31.md | **LIVE** V161 (`bb61de1`) |
| B32 invoice + receipts / payments / notes correction (Correct invoice, receipt, Release / re-allocate, Refund, Correct credit / debit note) | B32.md | **LIVE** V161 (`bb61de1`) |
| B33 quote / PO / bills / expenses / stock-in + sweep (Correct quote, PO, bill, supplier payment, expense, stock-in; challan check = Reopen) | B33.md | **LIVE** V161 (`bb61de1`) |
| B34 cross-checks + final regression (then CodeRabbit once) | B34.md | **LIVE** V161 (`bb61de1`); CodeRabbit round fixed (38 of 44), server 1936 / 0 |
| B35 "Sent" = a PDF exists (quote, PI, invoice, PO …; challan = posting decides, unchanged) + banner removal | B35.md | **LIVE** V167 (`3baf953`); server 1949 / 0; old Drafts with a PDF → Sent (4) |
| B36 daily / weekly rental units + generic set names | B36.md | **LIVE** V169 (`9d45c3f`); server 1953 / 0; Daily / Weekly lines invoiced by hand |
| B37 editable per-line Size on aluminium / tower set lines (SizeText) | B37.md | **LIVE** V172 (`d07bb2a` incl. B37b; rollback V171); server 1967 / 0; pg_b37 7 |
| B38 Alu mobile tower single / double width + Size "2.0 mL x W mW x 6.0 mH" prefill | B38.md | **LIVE** V175 (`edabc4d`; rollback V172); page only; pg_b37 9 |
| B39 Manpower supply + Subcontract quote types | B39.md | **LIVE** V178 (`c850f1c`; rollback V175); server 2003 / 0; pg_b39 12 |
| B40 Timesheets (bill Manpower / Subcontract from entered lines) | B40.md | **LIVE** V181 (`1192b42`; rollback V178); server 2044 / 0; pg_b40 15 |
| B41 edit billed timesheet entries until payment + PDF totals block + B40 CodeRabbit round 2 | B41.md | **LIVE** V183 (`b609915`; rollback V181); B41b CodeRabbit fixes **LIVE** V186 (`e541c5c`; rollback V183; PR #80); server 2068 / 0; pg_b40 16 |
| B42 feet units (ft, sq ft, cu ft) + version cleanup rule | B42.md | **LIVE** V189 (`efa1ee2`; rollback V186; PR #82); server 2085 / 0; pg_b42 7 |

Rhythm: one batch per chat. Before each New version read the real version count (Project history › Delete versions); above 150 delete down to the last 16 (never a deployed or rollback version). Each chat starts with the **previous batch's go-live** (the user's paste = the order), then builds its own batch up to the TEST install. Each batch file ends with the paste prompt for the next chat.
