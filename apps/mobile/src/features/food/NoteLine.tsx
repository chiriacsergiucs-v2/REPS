// The result line of a food form: an error is announced as an alert, a success as an alert too, so it is spoken when it appears (QG-15).
import { AppText, StatusBanner } from '@reps/ui-native';
import type { Note } from './forms.ts';

export function NoteLine({ note }: { note: Note | null }) {
  if (!note) return null;
  return note.tone === 'error' ? (
    <StatusBanner tone="error" message={note.text} />
  ) : (
    <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
      {note.text}
    </AppText>
  );
}
