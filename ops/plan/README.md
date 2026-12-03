# Ops plan — START HERE (every chat)
1. Read **only** this file + the one batch file the prompt names (+ METHOD.md when the batch builds code). **Never `project_read` claude/ops/AC_PLAN.md** — it is the archive (B1–B23, AC1/AC2, manual M0–M19). If one fact is truly needed from it, use `project_search` with a narrow query.
2. **LOCKED** = done, tested, live. Never rebuild, re-test, re-install, re-check or ask about it. Only the user can unlock an item ("unlock X").
3. Do only the batch the prompt names. Tick a box only when done and checked. At go-live: add one line to LOCKED here and mark the batch file LIVE, same commit.
4. Repo mirror: `ops/plan/` in Jamal4/coreaccess holds the same files (project: `claude/ops/plan/`) — keep both equal at each commit.

## LOCKED (short — details in the archive)
- App complete 30 Nov 2026 (B1–B23 + AC1 / AC2; final CodeRabbit run: no findings). Manual docs M0–M19 published (Index https://claude.ai/artifact/3SDRboEARDWTYPV6Lmf3BG).
- Live: main deployment `AKfycbzuf7yk…` = **V138** (B26b, code `31c3edd`; rollback V136). Repo main = B26b PR merge.
- B24 speed core LIVE 2 Dec 2026 (V132; speed cache cleared after go-live). Server 1756 / 0.
- B25 searchable dropdowns LIVE 2 Dec 2026 (V134, `51f0de5`; no server change). pg_b25 17.
- B26a tables (Sales / Projects / Yard / Workshop + paging, server search, list PDF / export) LIVE 3 Dec 2026 (V136, `3c4223c`). Server 1773 / 0, pg_b26a 19.
- B26b tables (Accounts / Procurement / HR) LIVE 3 Dec 2026 (V138, `31c3edd`). Server 1773 / 0, pg_b26b 24.
- Tests at lock: server **1737 / 0**; page tests and counts in METHOD.md.
- Standing rules (user): every PDF saved to Drive, opened from Drive, never downloaded; print pure black; every cancel / undo / write-off asked twice; PDFs in PDF › <type> › <year>, challans in the job's Challans folder; Docs API is off (Google-managed Cloud project) — don't plan on it; CAE/PO/2026/001 Robi — don't touch; change only what the batch names.

## Queue — item 15, speed + usability round (user 2 Dec 20:34–20:42)
| Batch | File | State |
|---|---|---|
| B24 speed core | B24.md | **LIVE** V132 (`be9d521`) |
| B25 searchable dropdowns | B25.md | **LIVE** V134 (`51f0de5`) |
| B26a tables: Sales / Projects / Yard / Workshop (+ paging, server search) | B26.md | **LIVE** V136 (`3c4223c`) |
| B26b tables: Accounts / Procurement / HR | B26.md | **LIVE** V138 (`31c3edd`) |
| B27 guidance in the app (+ scaffold type out of lists) | B27.md | part 1 built, TEST V140 (`d2ff473`) — part 2 or go-live next |
| B28 manual retake + screenshots to come + CodeRabbit | B28.md | — |

Rhythm: one batch per chat. Each chat starts with the **previous batch's go-live** (the user's paste = the order), then builds its own batch up to the TEST install. Each batch file ends with the paste prompt for the next chat.
