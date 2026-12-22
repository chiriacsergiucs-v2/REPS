// The one refocus hook of the web app: runs `onRefocus` each time the window regains focus, so a confirmed change made
// elsewhere shows at the next look (SCR-030 State ownership).
import { useEffect, useRef } from 'react';

export function useRefocus(onRefocus: () => void): void {
  const latest = useRef(onRefocus);
  useEffect(() => {
    latest.current = onRefocus;
  });
  useEffect(() => {
    const onFocus = () => latest.current();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);
}
