// Saving or sharing a picture of what a screen shows (Tasks 897 and 909; web: platform/share-picture.ts): the view is
// captured on this device with react-native-view-shot as base64 (the library writes no file of its own), written to the
// app's cache as a .png, which sign-out removes with the exports, and handed to the system share sheet. Nothing is
// uploaded (EN-5, QG-08). Logs carry a code only (QG-05).
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { logUnexpected } from '@reps/shared/logger';

/** Resolves false when the picture could not be made or the sheet could not be opened. */
export async function sharePicture(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<boolean> {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      logUnexpected({ source: 'picture', code: 'share_unavailable' });
      return false;
    }
    // useRenderInContext (iOS): the whole view is drawn, also the parts outside the visible screen.
    const data = await captureRef(view, { format: 'png', result: 'base64', useRenderInContext: true });
    const out = new File(Paths.cache, `${name}.png`);
    out.create({ overwrite: true });
    out.writeSync(data, { encoding: 'base64' });
    await Sharing.shareAsync(out.uri, { mimeType: 'image/png', UTI: 'public.png' });
    return true;
  } catch {
    logUnexpected({ source: 'picture', code: 'share_failed' });
    return false;
  }
}
