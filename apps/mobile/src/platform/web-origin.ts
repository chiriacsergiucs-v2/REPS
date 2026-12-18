// The web app's address for the phone (Task 722, Question 176): EXPO_PUBLIC_WEB_ORIGIN, `<origin><base>` of the web
// app, read at build time like the controller identity (controller.ts). Expo inlines `process.env.EXPO_PUBLIC_*` only as
// a static member access. Unset (or malformed: app.config.ts stops the build) means null: the invite screen then shows
// the code only and no link is recognized. No address is built in.
import { parseWebRoot } from '@reps/shared/web-origin';

const parsed = parseWebRoot(process.env.EXPO_PUBLIC_WEB_ORIGIN);

/** The web app's root without a trailing slash, e.g. "https://example.org/REPS"; null when this build has none. */
export const webRoot: string | null = parsed.ok ? parsed.value : null;
