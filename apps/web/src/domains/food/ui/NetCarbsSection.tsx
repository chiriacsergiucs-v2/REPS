// Net-carbohydrate toggle of the day summary (Task 305, PT-602; PF-021). The switch is the owner's `food_settings`
// row (C-FO-51 read, C-FO-40 save through `food_set_settings`), so the choice is still set after a reload. With it on, the
// day shows net carbohydrate = carbohydrate minus fibre (Question 105; sugar alcohols not subtracted), computed by the
// model `dayNetCarbs` over the day's entries: an entry whose carbohydrate or fibre is unknown has no number, it is
// counted as "without a value", and a day with no known entry reads "necunoscut", never 0. Fibre above carbohydrate is
// the typed error, shown as its message, never clamped. Not shown to a trainer, no settings screen. Texts through t().
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import type { CivilDate } from '@reps/shared/time';
import { dayNetCarbs, formatAmount, type FoodEntry } from '@reps/domain-food/model';
import type { FoodSettings, FoodSettingsData } from '@reps/domain-food';
import { Button, Checkbox } from '../../../ui-kit/index.ts';
import { withoutText } from './NutrientTotals.tsx';
import type { FoodContext } from './shared.ts';
import './food.css';

export interface NetCarbsSectionProps extends FoodContext {
  date: CivilDate;
  /** The day's live entries; the section shows nothing numeric for a day with none (AC-F017-05). */
  entries: ReadonlyArray<FoodEntry>;
  settings: FoodSettingsData;
}

export function NetCarbsSection(props: NetCarbsSectionProps): ReactElement {
  const { settings, accountId, entries, online } = props;
  const [current, setCurrent] = useState<FoodSettings | null>(null);
  const [problem, setProblem] = useState<'save' | 'offline' | null>(null);
  // A failed settings read is its own state: the switch is not drawn as off when the stored choice is unknown (QG-15).
  const [readError, setReadError] = useState<{ readonly kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    void settings.getSettings({ accountId }).then((result) => {
      if (!live) return;
      if (result.ok) setCurrent(result.value);
      setReadError(result.ok ? null : result.error);
    });
    return () => {
      live = false;
    };
  }, [settings, accountId, attempt]);

  const change = async (netCarbsMode: boolean): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setProblem('offline');
    inFlight.current = true;
    setProblem(null);
    const done = await runWithPending(
      pendingKey(accountId, 'food_set_settings', 'netCarbsMode'),
      { netCarbsMode },
      (operationId) => settings.setNetCarbsMode(netCarbsMode, { operationId, accountId }),
    );
    inFlight.current = false;
    if (done.ok) setCurrent(done.value);
    else setProblem('save');
  };

  const on = current?.netCarbsMode === true;
  const net = on && entries.length > 0 ? dayNetCarbs(entries) : null;
  let netLine: string | null = null;
  if (net && net.ok) {
    const value =
      net.value.grams === null ? t('food.report.unknown') : `${formatAmount(net.value.grams)} ${t('food.measure.g')}`;
    const line = t('food.netCarbs.label', { value });
    netLine =
      net.value.grams !== null && net.value.entriesWithout > 0
        ? `${line} · ${withoutText(net.value.entriesWithout)}`
        : line;
  }
  return (
    <section aria-label={t('food.netCarbs.toggle')} className="food__netcarbs">
      {readError && current === null ? (
        <>
          {/* Offline is the banner's news: the line adds no alert of its own then. */}
          <p role={readError.kind === 'offline' ? undefined : 'alert'} className="field__error">
            {t('food.netCarbs.readFailed')}
          </p>
          <Button
            variant="secondary"
            accessibleName={t('a11y.itemAction', { action: t('action.retry'), item: t('food.netCarbs.toggle') })}
            onPress={() => setAttempt((n) => n + 1)}
          >
            {t('action.retry')}
          </Button>
        </>
      ) : (
        <Checkbox label={t('food.netCarbs.toggle')} checked={on} onChange={(value) => void change(value)} />
      )}
      {problem === 'save' || problem === 'offline' ? (
        <p role="alert" className="field__error">
          {t(problem === 'offline' ? 'error.offlineWrite' : 'error.generic')}
        </p>
      ) : null}
      {net && !net.ok ? <p role="alert">{t(net.error.messageKey)}</p> : null}
      {netLine ? <p className="food__totals">{netLine}</p> : null}
    </section>
  );
}
