// SCR-071 Scan product (Task 254, PT-506; F-015): the camera reads a code, the local catalog copy is asked for it and a
// product found opens the label form. An unknown or unreadable code opens the fallback sheet (UI-145); a refused camera
// or a browser without a code reader shows its message. Search by name and the manual label are always offered. No frame
// or code leaves the device except the code sent to the database lookup, and none is logged (QG-05, QG-08).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import {
  resolveScannedCode,
  type CatalogProduct,
  type CatalogReads,
  type FoodPersonalFoods,
  type PersonalFood,
} from '@reps/domain-food';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { loadDecoder, openCamera, startScan } from '../../../platform/camera/index.ts';
import { afterDialogClosed, BackControl, Button, ListRow, readFailureText, ReadError } from '../../../ui-kit/index.ts';
import { ScanFallbackSheet, type ScanFallbackReason } from './ScanFallbackSheet.tsx';
import { LogAmount, personalLogSource } from './LogAmount.tsx';
import { BASIS_KEY, energyText, type FoodContext } from './shared.ts';
import './food.css';

export interface BarcodeScanScreenProps extends FoodContext {
  reads: Pick<CatalogReads, 'lookupGtin'>;
  date: CivilDate;
  searchPath: string;
  labelPath: string;
  onPick(product: CatalogProduct): void;
  /** The own foods, asked before the catalog (Task 291); absent while F-028 is off. */
  personalFoods?: Pick<FoodPersonalFoods, 'listPersonalFoods'>;
}

type State =
  | { kind: 'scanning' }
  | { kind: 'looking' }
  | { kind: 'own'; food: PersonalFood }
  | { kind: 'fallback'; reason: ScanFallbackReason }
  /** The sheet is closing before the screen is left: it takes its history entry back first. */
  | { kind: 'leaving' }
  | { kind: 'error'; message: string };

export function BarcodeScanScreen(props: BarcodeScanScreenProps): ReactElement {
  const { reads, nav, date, searchPath, labelPath, onPick, personalFoods, accountId } = props;
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>({ kind: 'scanning' });
  const [attempt, setAttempt] = useState(0);
  // The result replaces the camera view, so its heading takes the focus and is read out.
  const ownHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (state.kind === 'own') ownHeading.current?.focus();
  }, [state.kind]);

  useEffect(() => {
    document.title = `${t('food.scan.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let release = (): void => undefined;
    const run = async (): Promise<void> => {
      // Without a code reader the camera is not asked for at all.
      const decoder = await loadDecoder();
      if (controller.signal.aborted) return;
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
          // Codes compare in the 14-digit form, as the catalog lookup does.
          const ownLookup =
            __FEATURE_F_028__ && personalFoods
              ? async (code: string) => {
                  const list = await personalFoods.listPersonalFoods({ accountId });
                  if (!list.ok) return list;
                  const wanted = code.padStart(14, '0');
                  return ok(list.value.find((f) => f.code?.padStart(14, '0') === wanted) ?? null);
                }
              : undefined;
          void resolveScannedCode<PersonalFood>(event.code.value, (code) => reads.lookupGtin(code), ownLookup).then(
            (result) => {
              if (controller.signal.aborted) return;
              if (result.kind === 'own') return setState({ kind: 'own', food: result.food });
              if (result.kind === 'found') return onPick(result.product);
              if (result.kind === 'failed') return setState({ kind: 'error', message: readFailureText(result.error) });
              setState({ kind: 'fallback', reason: result.kind });
            },
          );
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
  }, [attempt, reads, onPick, personalFoods, accountId]);

  const again = () => {
    setState({ kind: 'scanning' });
    setAttempt((n) => n + 1);
  };

  const leave = (path: string) => {
    setState({ kind: 'leaving' });
    afterDialogClosed(() => nav.go(path));
  };

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(nav.day(date))} />
      <h1 tabIndex={-1} className="screen__title">
        {t('food.scan.title')}
      </h1>
      {state.kind === 'scanning' ? <p className="b5-scan__hint">{t('food.scan.hint')}</p> : null}
      <div className={state.kind === 'scanning' || state.kind === 'looking' ? 'card b5-scan' : 'b5-scan'}>
        {state.kind === 'scanning' || state.kind === 'looking' ? (
          <>
            <div className="b5-scan__head">
              <span className="field__label">{t('food.scan.video')}</span>
              {state.kind === 'scanning' ? <span className="badge">{t('food.scan.active')}</span> : null}
            </div>
            <div className="food__viewfinder">
              <video
                ref={video}
                className="food__camera"
                aria-label={t('food.scan.video')}
                autoPlay
                muted
                playsInline
              />
              <span className="food__viewfinder-marks" aria-hidden="true" />
            </div>
          </>
        ) : null}
        {/* Always mounted: a status that arrives with its text is not reliably read out. */}
        <p role="status" className="b5-scan__status">
          {state.kind === 'looking' ? (
            <>
              <span className="spinner" aria-hidden="true" />
              {t('food.scan.looking')}
            </>
          ) : (
            ''
          )}
        </p>
      </div>
      {__FEATURE_F_028__ && state.kind === 'own' ? (
        <section aria-labelledby="scan-own" className="card">
          <h2 id="scan-own" ref={ownHeading} tabIndex={-1} className="card__title">
            {t('food.scan.own')}
          </h2>
          <ListRow
            icon="utensils"
            iconTone="fresh"
            title={state.food.name}
            meta={t('food.personal.rowMeta', {
              energy: energyText(state.food.energyValue, state.food.energyUnit),
              basis: t(BASIS_KEY[state.food.basis]),
            })}
          />
          <LogAmount sourceId={state.food.id} ctx={props} source={personalLogSource(state.food)} />
          <Button variant="secondary" icon="barcode" onPress={again}>
            {t('food.scan.again')}
          </Button>
        </section>
      ) : null}
      {state.kind === 'error' ? (
        <ReadError text={state.message} onRetry={again} retryLabel={t('food.scan.again')} />
      ) : null}
      <ul className="food__menu-items b5-links">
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
        onEnterLabel={() => leave(labelPath)}
        onSearchName={() => leave(searchPath)}
        onCancel={again}
        accountId={props.accountId}
      />
    </div>
  );
}
