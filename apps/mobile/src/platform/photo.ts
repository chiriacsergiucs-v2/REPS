// The phone's photo door for the catalog problem report (F-135): take or choose photos with expo-image-picker and write
// each one again with expo-image-manipulator, so that no location or other metadata is left. The copies made in the app's
// cache are deleted after use. Nothing here reaches the network (EN-5); logs carry a code only, never a name (QG-05).
import { logUnexpected } from '@reps/shared/logger';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type PickedPhoto = { uri: string; name: string | null; type: string; size: number };

export type PickResult = { kind: 'photos'; photos: PickedPhoto[] } | { kind: 'denied' } | { kind: 'failed' };

/** Deletes a copy in the app's cache; a file anywhere else is never touched. */
export function removePhotoCopy(uri: string): void {
  if (!uri.startsWith(Paths.cache.uri)) return;
  try {
    new File(uri).delete();
  } catch {
    logUnexpected({ source: 'food.report', code: 'cache_delete_failed' });
  }
}

// An iPhone keeps photos as HEIC; they are written again as JPEG, as a browser does when one is uploaded.
const typeOf = (mime: string): string => (mime === 'image/heic' || mime === 'image/heif' ? 'image/jpeg' : mime);

export async function pickPhotos(from: 'camera' | 'library'): Promise<PickResult> {
  try {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      exif: false,
      quality: from === 'camera' ? 0.7 : 1,
    };
    if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { kind: 'denied' };
    const picked =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: true });
    if (picked.canceled) return { kind: 'photos', photos: [] };
    return {
      kind: 'photos',
      photos: picked.assets.map((asset) => ({
        uri: asset.uri,
        name: asset.fileName ?? null,
        type: typeOf(asset.mimeType ?? 'image/jpeg'),
        size: asset.fileSize ?? new File(asset.uri).size,
      })),
    };
  } catch {
    logUnexpected({ source: 'food.report', code: 'photo_pick_failed' });
    return { kind: 'failed' };
  }
}

/** The photo written again at its own size; PNG stays PNG, everything else becomes JPEG. Null when it cannot be written. */
export async function reencodePhoto(photo: {
  uri: string;
  type: string;
}): Promise<{ type: string; size: number; data: ArrayBuffer } | null> {
  const png = photo.type === 'image/png';
  let copy: string | null = null;
  try {
    const image = await ImageManipulator.manipulate(photo.uri).renderAsync();
    const saved = await image.saveAsync({ format: png ? SaveFormat.PNG : SaveFormat.JPEG, compress: 0.92 });
    copy = saved.uri;
    const data = await new File(saved.uri).arrayBuffer();
    return { type: png ? 'image/png' : 'image/jpeg', size: data.byteLength, data };
  } catch {
    logUnexpected({ source: 'food.report', code: 'photo_reencode_failed' });
    return null;
  } finally {
    if (copy) removePhotoCopy(copy);
  }
}
