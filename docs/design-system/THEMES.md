# Themes

| Id | Catalogue id | Primary (light / dark) | Background (light / dark) | Radius | Material (web) |
| --- | --- | --- | --- | --- | --- |
| `reps` (default) | none | artifact | artifact | artifact | artifact |
| `quiet-luxury` | `original-14-0` | `#a48169` / `#a48169` | `#f5eee4` / `#27231f` | 9 | serif headings, flat |
| `liquid-glass` | `original-20-0` | `#4380d6` / `#6b9ee4` | `#ebf3fa` / `#162c4a` | 24 (16 small) | two washes, blur |
| `dark-titanium` | `new-67` | `#2f353d` / `#c1c7cc` | `#edf0f3` / `#14171c` | 10 (8 small) | brushed grain, inset highlight |

Where a catalogue colour failed contrast, a derived colour is used and the catalogue value stays as `accent` or `fresh`.
`tests/shared/theme-contrast.test.ts` checks text at 4.5:1 and brand fills, control borders and focus at 3:1.

The theme is chosen in **Cont › Aspect › Temă**, together with light, dark or system. It is stored with the appearance
choice on the device only. With reduced transparency the washes are not drawn.
