// SCR-071 Scan product (Task 254, PT-506; F-015): the camera reads a code, the local catalog copy is asked for it and a
// product found opens the label form. An unknown or unreadable code opens the fallback sheet (UI-145); a refused camera
// or a browser without a code reader shows its message. Search by name and the manual label are always offered. No frame
// or code leaves the device except the code sent to the database lookup, and none is logged (QG-05, QG-08).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { resolveScannedCode, type CatalogProduct, type CatalogReads } from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import { nativeDecoder, openCamera, startScan } from '../../../platform/camera/index.ts';
import { Button, readFailureText } from '../../../ui-kit/index.ts';
import { ScanFallbackSheet, type ScanFallbackReason } from './ScanFallbackSheet.tsx';
import type { FoodContext } from './shared.ts';
import './food.css';

export interface BarcodeScanScreenProps extends FoodContext {
  reads: Pick<CatalogReads, 'lookupGtin'>;
  date: CivilDate;
  searchPath: string;
  labelPath: string;
  onPick(product: CatalogProduct): void;
}

type State =
  | { kind: 'scanning' }
  | { kind: 'looking' }
  | { kind: 'fallback'; reason: ScanFallbackReason }
  | { kind: 'error'; message: string };

export function BarcodeScanScreen(props: BarcodeScanScreenProps): ReactElement {
  const { reads, nav, date, searchPath, labelPath, onPick } = props;
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>({ kind: 'scanning' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    document.title = `${t('food.scan.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let release = (): void => undefined;
    const run = async (): Promise<void> => {
      // Without a code reader the camera is not asked for at all.
      const decoder = nativeDecoder();
      if (!decoder.ok) return setState({ kind: 'error', message: decoder.error.message });
      const camera = await openCamera(undefined, controller.signal);
      if (controller.signal.aborted) return;
      if (!camera.ok) return setState({ kind: 'error', message: camera.error.message });
      release = camera.value.stop;
      const element = video.current;
      if (!element) return release();
      element.srcObject = camera.value.stream;
      // Autoplay covers a refused play(); a scan of a video with no frame is skipped by startScan.
      void element.play()?.catch(() => undefined);
      const scan = startScan({
        video: element,
        decoder: decoder.value,
        onEvent: (event) => {
          release();
          if (event.kind === 'failed') return setState({ kind: 'error', message: event.error.message });
          setState({ kind: 'looking' });
          void resolveScannedCode(event.code.value, (code) => reads.lookupGtin(code)).then((result) => {
            if (controller.signal.aborted) return;
            if (result.kind === 'found') return onPick(result.product);
            if (result.kind === 'failed') return setState({ kind: 'error', message: readFailureText(result.error) });
            setState({ kind: 'fallback', reason: result.kind });
          });
        },
      });
      const stop = camera.value.stop;
      release = () => {
        scan.stop();
        stop();
      };
    };
    void run();
    return () => {
      controller.abort();
      release();
    };
  }, [attempt, reads, onPick]);

  const again = () => {
    setState({ kind: 'scanning' });
    setAttempt((n) => n + 1);
  };

  return (
    <div className="screen food">
      <button type="button" className="btn btn--text back" onClick={() => nav.back(nav.day(date))}>
        <span className="btn__label">{t('action.back')}</span>
      </button>
      <h1 tabIndex={-1} className="screen__title">
        {t('food.scan.title')}
      </h1>
      {state.kind === 'scanning' ? (
        <>
          <p>{t('food.scan.hint')}</p>
          <video ref={video} className="food__camera" aria-label={t('food.scan.video')} autoPlay muted playsInline />
        </>
      ) : null}
      {state.kind === 'looking' ? <p role="status">{t('food.scan.looking')}</p> : null}
      {state.kind === 'error' ? (
        <>
          <p role="alert">{state.message}</p>
          <Button variant="secondary" onPress={again}>
            {t('food.scan.again')}
          </Button>
        </>
      ) : null}
      <ul className="food__menu-items">
        <li>
          <a className="link" href={nav.href(searchPath)}>
            {t('food.scan.fallback.searchName')}
          </a>
        </li>
        <li>
          <a className="link" href={nav.href(labelPath)}>
            {t('food.scan.fallback.enterLabel')}
          </a>
        </li>
      </ul>
      <ScanFallbackSheet
        open={state.kind === 'fallback'}
        reason={state.kind === 'fallback' ? state.reason : 'not_found'}
        onEnterLabel={() => nav.go(labelPath)}
        onSearchName={() => nav.go(searchPath)}
        onCancel={again}
      />
    </div>
  );
}
