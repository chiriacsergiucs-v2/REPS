// CMP-028 Icon set (the Reps design-system artifact): the same monochrome paths as the web kit's Icon
// (apps/web/src/ui-kit/Icon.tsx), drawn here with react-native-svg; always decorative next to visible text or inside a
// named icon button (Task 919).
import type { ColorName } from '@reps/tokens';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from './theme.tsx';

const PATHS = {
  notebook: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M9 7h6M9 11h6M4 7h2M4 12h2M4 17h2',
  bowl: 'M3 11h18a9 9 0 0 1-18 0zM8 20h8M9 7c0-1.5 1-2 1-3M13 7c0-1.5 1-2 1-3',
  dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 6',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  'chevron-left': 'M15 5l-7 7 7 7',
  'chevron-right': 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  'more-vertical': 'M12 5h.01M12 12h.01M12 19h.01',
  check: 'M5 12.5l4.5 4.5L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  share:
    'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  chart: 'M4 20h16M6 16v-4M11 16V8M16 16v-6M20 16V5',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export type IconProps = {
  name: IconName;
  size?: 20 | 24;
  /** A token colour name; defaults to the theme's current text colour (`ink`). */
  color?: ColorName;
};

/** A decorative icon; always paired with visible text or an accessibility label on its own pressable. */
export function Icon({ name, size = 20, color = 'ink' }: IconProps) {
  const theme = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      focusable={false}
      testID={'icon-' + name}
    >
      <Path d={PATHS[name]} stroke={theme.colors[color]} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
