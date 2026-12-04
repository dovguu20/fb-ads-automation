# Europe Agency — Round 09

Nine variants built on the Round 08 winner (`C06`, pink editorial / contact-sheet style: 2 leads, both rated good by the owner on 2026-09-17). Four of them carry the approved income range (owner request, same day).

| ID | Photo plate | Headline | Idea |
|---|---|---|---|
| `EA-R09-09-01` | Round 04 clean plate `02C` (winner photo) | ДЛЯ СТАРТА НУЖЕН ТОЛЬКО СМАРТФОН. / ЗАРАБАТЫВАЙ НА ОНЛИКЕ. | Winner photo, approved copy angle 2 |
| `EA-R09-09-02` | Round 04 clean plate `02C` (winner photo) | ОДИН СЪЁМОЧНЫЙ ДЕНЬ В МЕСЯЦ. / ОПЫТ НЕ НУЖЕН. | Winner photo, approved copy angles 3 + 2 |
| `EA-R09-09-03` | Round 04 clean plate `02C`, mirrored | СОЗДАВАЙ КОНТЕНТ. / ЗАРАБАТЫВАЙ НА ОНЛИКЕ. | Same photo, model left / film strip right |
| `EA-R09-09-04` | Round 06 base `02C` (pink studio, ring light, film strips) | original headline | Sister photo, same family |
| `EA-R09-09-05` | Round 06 base `02A` (pink/white wall portrait) | original headline | Sister photo, same family |
| `EA-R09-09-06` | winner photo | ВЫПЛАТЫ ОТ $1 000 ДО $5 000 В МЕСЯЦ. + qualifier | Income, approved angle 5 |
| `EA-R09-09-07` | winner photo, mirrored | ВЫПЛАТЫ ОТ $1 000 ДО $5 000 В МЕСЯЦ. + qualifier | Income, mirrored |
| `EA-R09-09-08` | Round 06 base `02C` | ВЫПЛАТЫ МОДЕЛЕЙ ОТ $1 000 ДО $5 000 В МЕСЯЦ. + qualifier | Income, sister photo |
| `EA-R09-09-09` | Round 06 base `02A` | ВЫПЛАТЫ ОТ $1 000 ДО $5 000 В МЕСЯЦ. + qualifier | Income, sister photo |

Qualifier on every income variant (approved wording): «Результат зависит от работы и индивидуальных показателей.»

## Rules kept from Round 08 and the 2026-09-17 QA pass

- 941×1672 PNG; no headline text above y≈245 (Stories UI / 4:5 feed crop) or below y≈1338 (Meta CTA zone); no in-image CTA.
- Copy only from approved `creative/COPY_DRAFTS.md`; income figures only from angle 5 and always with the qualifier. `НА ОНЛИКЕ.` is intentional slang, not a typo.
- Typography: Oswald 700 condensed to 86% width, black + pink, thin pink rule, fixed EUROPE / AGENCY lock-up (bar always left, never mirrored), pink registration crosses on the winner-plate variants. Every line is measured and fitted to its column so nothing covers the face.
- Round 06 4:5 plates are extended to 9:16 by repeating their top edge; for the wall plate the pink edge is continued along its real diagonal and the grey shadow column is faded to white.
- Film-strip edge markings are part of the winner's photo and stay.

## Files

- `output/EA-R09-09-01.png` … `output/EA-R09-09-09.png` — final ads.
- `contact-sheet.jpg` — review sheet.
- `manifest.json` — file list with SHA-256 (all unique).

## Re-render

```bash
cd creative/generator
node src/render-round-09.mjs
```

Oswald must resolve (project fonts via `creative/fonts/fonts.conf`, or the four project TTFs installed in `~/Library/Fonts`); the script aborts if the fallback font is used.

## Known limits

- New photographs in the exact winner look (white grunge + magenta brush stroke) need the image generator that produced Rounds 03–06; this round reuses existing clean plates only.
- Meta may reject income figures ("unrealistic outcomes"); the income variants are separate files so they can be tested against the non-income ones and dropped without touching the rest.

## Not done here

No Meta upload, no campaign objects, no launch: those remain separate owner-approved steps (see `automation/README.md`).
