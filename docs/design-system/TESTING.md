# Testing

| Check | Command |
| --- | --- |
| Theme contrast, presets | `pnpm exec vitest run tests/shared/theme-contrast tests/shared/dashboard-presets` |
| App and server widget lists | `pnpm exec vitest run tests/shared/dashboard-registry` |
| Web screens | `pnpm test` |
| Expo screens | `pnpm --filter @reps/mobile test` |
| Generated theme files | `pnpm tokens:check` |

Not built: a developer gallery and visual regression over the 18 theme, mode and layout combinations
(`planning/test-gaps.md`, Task 912).

## Developer examples

```ts
import { DESIGN_IDS, DESIGNS, parseDesignId, applyDesign } from '@reps/tokens/themes';
import { MAX_WIDGETS, MAX_LAYOUT_BYTES, parseLayout, validateLayout, addWidget, moveWidget, resizeWidget,
  configureWidget, removeWidget, reconcileLayout } from '@reps/shared/dashboard';
import { PRESET_IDS, PRESETS, presetLayout, editablePreset } from '@reps/shared/dashboard-presets';

// 1. every theme id
DESIGN_IDS;
// 2. accept a catalogue id
parseDesignId('original-20-0'); // 'liquid-glass'
// 3. refuse unknown text
parseDesignId('x'); // null
// 4. a theme's dark colours
DESIGNS['dark-titanium'].dark.colors.brand;
// 5. its radius
DESIGNS['quiet-luxury'].radius.md;
// 6. lay a theme over the native base
applyDesign(baseTheme, 'liquid-glass');
// 7. keep the Reps look
applyDesign(baseTheme, 'reps'); // unchanged
// 8. the preset ids
PRESET_IDS;
// 9. a preset's slots
PRESETS.daily;
// 10. the home default
presetLayout('daily', registry);
// 11. a preset the editor may save
editablePreset('progress', registry);
// 12. read untrusted input
parseLayout(JSON.parse(text));
// 13. check it against the registry
validateLayout(layout, registry);
// 14. add
addWidget(layout, registry, 'water_today', 'water_today');
// 15. move to the top
moveWidget(layout, 'water_today', 0);
// 16. resize
resizeWidget(layout, registry, 'water_today', 'M');
// 17. configure
configureWidget(layout, registry, 'estimated_1rm', { exerciseId });
// 18. remove
removeWidget(layout, registry, 'water_today');
// 19. drop what this build cannot show
reconcileLayout(layout, registry, new Set(['F-017']), []);
// 20. the limits
[MAX_WIDGETS, MAX_LAYOUT_BYTES];
```
