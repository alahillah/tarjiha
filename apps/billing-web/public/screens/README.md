# App screenshots (interactive prototype)

The homepage hero (`components/product-preview.tsx`) is a **clickable
prototype**: tap a quick-action (Quran/Adhkar/Qibla) on the Home screenshot to
open that screen, tap the back arrow to return, tap a bottom tab to switch —
like the real app. It uses real screenshots, so it's pixel-perfect.

> The tap targets ("hotspots") are positioned in % over each screenshot, so
> they must be **calibrated to the exact screenshots** you add. After dropping
> the files in, the coordinates in `product-preview.tsx` get nudged so each tap
> lands on the right button.

Each screen needs a **light** and a **dark** file. Names must match the
`file` base in `product-preview.tsx`:

| Screen        | Light file        | Dark file        |
| ------------- | ----------------- | ---------------- |
| Prayer times  | `home-light.png`  | `home-dark.png`  |
| Quran         | `quran-light.png` | `quran-dark.png` |
| Adhkar        | `adhkar-light.png`| `adhkar-dark.png`|
| Qibla         | `qibla-light.png` | `qibla-dark.png` |
| Scholar Q&A   | `feed-light.png`  | `feed-dark.png`  |

Guidelines:

- Clean iPhone screenshots (full screen, status bar included).
- **All screenshots the same dimensions** (e.g. 1170×2532 or 1290×2796) so
  the frame doesn't resize between screens or themes.
- PNG is fine; they'll be compressed afterwards.
- Have fewer screens? Remove the matching entries from the `SCREENS` array in
  `product-preview.tsx`. Only one theme? Use the same file for both names.
