# Europe Agency — Round 06

Complete rebuild of the approved 15-static-creative test pack.

## What changed

- 15 newly generated photographic compositions; no old Round 04/05 base was reused.
- Five directions with three different compositions each.
- Real local display fonts are loaded before the image renderer starts.
- The complete headline sits in the upper safe area.
- No artwork contains a fake CTA button.
- Subjects are adult Eastern-European women in contemporary, fully SFW creator styling.
- Final format: 1080×1350 PNG for Meta feed.

## Files

- `output/EA-R06-01A.png` … `output/EA-R06-05C.png` — final ads.
- `contact-sheet.png` — review sheet.
- `bases/` — clean generated photographic bases.
- `PROMPTS.md` — final generation prompt set.
- `ART_DIRECTION.md` — fixed design rules.
- `Europe-Agency-R06-full-rebuild.zip` — delivery archive.

## Re-render

```bash
cd creative/generator
node src/render-round-06.mjs
```
