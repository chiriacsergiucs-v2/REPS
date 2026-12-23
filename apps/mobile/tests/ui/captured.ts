// Tasks 897 and 909: what react-native-view-shot would draw. Under Jest the ref handed to `captureRef` is the View mock,
// whose props hold the element tree inside the captured view; this reads the strings of that tree. Not a test file.
import type { ReactNode } from 'react';

function strings(node: ReactNode): string[] {
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(strings);
  return node && typeof node === 'object' && 'props' in node
    ? strings((node.props as { children?: ReactNode }).children)
    : [];
}

export const capturedTexts = (view: unknown): string[] =>
  strings((view as { current: { props: { children: ReactNode } } }).current.props.children);
