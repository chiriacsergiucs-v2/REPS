// SCR-081 Training schedule (Task 158, PF-037 F-108; UI-157, C-ST-43..C-ST-45): the week as seven days, Monday first, each
// with its type (hard, easy or rest) and an override sheet for one date. Owner-only: there is no trainer path (ADR-034
// revision 2026-12-20). Saves are one command each with the operation id held across an unconfirmed answer (BR-019); a
// stale revision reloads the week and says so (BR-020). The sheet sets an override with no detail: no source defines the
// detail payload (C-ST-44), so none is invented. Each override of a day has its own remove button.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { tScheduleRemove } from '@reps/i18n/w2strength';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import type { ScheduleServer } from '@reps/domain-strength';
import {
  DAY_TYPES,
  OVERRIDE_ACTIONS,
  scheduleProblemKey,
  validateScheduleOverride,
  weekStartOfDate,
  weekView,
  type DayType,
  type OverrideAction,
  type ScheduleDay,
  type ScheduleError,
  type ScheduleOverride,
  type WeekSchedule,
  type WeekViewDay,
} from '@reps/domain-strength/model';
import {
  BottomSheet,
  Button,
  ChoiceGroup,
  DateStepper,
  Icon,
  ListRow,
  LoadingState,
  useDocumentTitle,
  ReadError,
} from '../../../ui-kit/index.ts';
import { baseCommandMessage, Problem, type StrengthContext } from './shared.tsx';
import './strength.css';
import '../../../ui-kit/screens/b12.css';

type Sheet = { date: CivilDate; action: OverrideAction | null };

/** The typed message of a schedule error (every kind of C-ST-43, C-ST-44 and the common ones). */
function scheduleErrorKey(error: ScheduleError | CommandError<ScheduleError>): MessageKey {
  return scheduleProblemKey(error) ?? baseCommandMessage(error as CommandError<ScheduleError>) ?? 'error.generic';
}

const dayHeadingId = (date: CivilDate) => `schedule-day-${date}`;
const weekdayKey = (weekday: number) => `schedule.weekday.${weekday}` as MessageKey;
/** Romanian writes weekdays in lowercase inside a sentence. */
const inSentence = (day: string) => day.toLocaleLowerCase('ro-RO');

export function ScheduleScreen({ ctx, server }: { ctx: StrengthContext; server: ScheduleServer }): ReactElement {
  const { accountId, now, zone } = ctx;
  const today = civilDateAt(now(), zone);
  const [weekStart, setWeekStart] = useState<CivilDate>(weekStartOfDate(today));
  // The read is kept with the week it answers for, so a week change shows "loading" until its own answer arrives.
  const [read, setRead] = useState<{ week: CivilDate; result: WeekSchedule | 'failed' } | null>(null);
  const schedule: WeekSchedule | 'loading' | 'failed' = read && read.week === weekStart ? read.result : 'loading';
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  useDocumentTitle(t('schedule.title'));

  // A save can outlive a week change, so the reload after it asks for the week on screen now, and an answer for a week
  // the person has left is dropped.
  const shownWeek = useRef(weekStart);
  useEffect(() => {
    shownWeek.current = weekStart;
  }, [weekStart]);

  const load = useCallback(async () => {
    const week = shownWeek.current;
    const answer = await server.readWeekSchedule(week);
    if (!answer.ok && answer.error.kind === 'unauthenticated') ctx.sessionEnded();
    if (week !== shownWeek.current) return;
    setRead({ week, result: answer.ok ? answer.value : 'failed' });
  }, [server, ctx]);

  useEffect(() => {
    let live = true;
    void server.readWeekSchedule(weekStart).then((answer) => {
      if (!live) return;
      if (!answer.ok && answer.error.kind === 'unauthenticated') ctx.sessionEnded();
      setRead({ week: weekStart, result: answer.ok ? answer.value : 'failed' });
    });
    return () => {
      live = false;
    };
    // ctx is rebuilt by the shell; only the week and the server decide a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, weekStart]);

  /** The text of a failed save; a stale answer, an unauthenticated one and the rest each end in a typed message. */
  const failed = async (error: CommandError<ScheduleError>): Promise<string> => {
    if (error.kind === 'unauthenticated') ctx.sessionEnded();
    if (error.kind === 'stale_revision') await load();
    if (error.kind === 'not_found') {
      await load();
      return tScheduleRemove('schedule.error.gone');
    }
    return t(scheduleErrorKey(error));
  };

  const removeOverride = async (override: ScheduleOverride) => {
    if (saving) return;
    setProblem(null);
    setStatus('');
    setSaving(true);
    const input = { override, baseRevision: override.revision };
    const done = await runWithPending<Pick<ScheduleOverride, 'date' | 'action'>, ScheduleError>(
      pendingKey(accountId, 'schedule-override-remove', `${override.date}|${override.action}`),
      { date: override.date, action: override.action, baseRevision: override.revision },
      (operationId) => server.removeScheduleOverride(input, { operationId, accountId }),
    );
    setSaving(false);
    if (!done.ok) {
      setProblem(await failed(done.error));
      return;
    }
    // The pressed button leaves with its override: focus goes to the day's heading.
    document.getElementById(dayHeadingId(override.date))?.focus();
    await load();
    setStatus(tScheduleRemove('schedule.override.removed'));
  };

  const saveDay = async (view: WeekViewDay, dayType: DayType) => {
    if (saving) return;
    setProblem(null);
    setStatus('');
    setSaving(true);
    const baseRevision = view.day?.revision ?? 0;
    const day = {
      weekday: view.weekday,
      dayType,
      ...(view.day?.plannedRoutineId ? { plannedRoutineId: view.day.plannedRoutineId } : {}),
    };
    const done = await runWithPending<ScheduleDay, ScheduleError>(
      pendingKey(accountId, 'schedule-day', String(view.weekday)),
      { day, baseRevision },
      (operationId) => server.saveScheduleDay({ day, baseRevision }, { operationId, accountId }),
    );
    setSaving(false);
    if (!done.ok) {
      setProblem(await failed(done.error));
      return;
    }
    await load();
    setStatus(t('schedule.saved'));
  };

  const saveOverride = async (current: Sheet, week: WeekSchedule) => {
    if (saving) return;
    setProblem(null);
    const checked = validateScheduleOverride({ date: current.date, action: current.action }, week.days);
    if (!checked.ok) {
      setProblem(t(scheduleErrorKey(checked.error)));
      return;
    }
    const override = checked.value;
    const baseRevision =
      week.overrides.find((o) => o.date === override.date && o.action === override.action)?.revision ?? 0;
    setSaving(true);
    const done = await runWithPending<ScheduleOverride, ScheduleError>(
      pendingKey(accountId, 'schedule-override', `${override.date}|${override.action}`),
      { override, baseRevision },
      (operationId) => server.setScheduleOverride({ override, baseRevision }, { operationId, accountId }),
    );
    setSaving(false);
    if (!done.ok) {
      setProblem(await failed(done.error));
      return;
    }
    setSheet(null);
    await load();
    setStatus(t('schedule.saved'));
  };

  const openSheet = (date: CivilDate) => {
    setProblem(null);
    setStatus('');
    setSheet({ date, action: null });
  };

  const view = schedule !== 'loading' && schedule !== 'failed' ? weekView(schedule) : null;
  const sheetDay = sheet && view ? view.find((d) => d.date === sheet.date) : undefined;

  // Shown where the person is: in the day's sheet while it is open, on the page otherwise.
  const saveStatus = (
    <div className="save-status" role="status" aria-live="polite">
      {saving ? <span aria-busy="true">{t('state.saving')}</span> : status}
    </div>
  );

  return (
    <section className="strength schedule">
      <h1 tabIndex={-1} className="screen__title">
        {t('schedule.title')}
      </h1>
      <p>{t('schedule.intro')}</p>
      <div className="card schedule__week">
        <DateStepper mode="week" value={weekStart} onChange={setWeekStart} />
        {weekStart === weekStartOfDate(today) ? (
          <p className="strength__week schedule__pill">
            <Icon name="calendar" />
            {t('schedule.weekThis')}
          </p>
        ) : (
          <Button variant="text" icon="calendar" onPress={() => setWeekStart(weekStartOfDate(today))}>
            {t('schedule.weekNow')}
          </Button>
        )}
      </div>
      {sheet ? null : <Problem text={problem} />}
      {sheet ? null : saveStatus}
      {schedule === 'loading' ? <LoadingState rows={3} /> : null}
      {schedule === 'failed' ? <ReadError text={t('schedule.loadFailed')} onRetry={() => void load()} /> : null}
      {view ? (
        <ul className="list">
          {view.map((entry) => (
            <li key={entry.date} data-daytype={entry.day?.dayType ?? 'unset'}>
              <ListRow
                title={[t(weekdayKey(entry.weekday)), formatCivilDate(entry.date, 'dayMonth')].join(' ')}
                meta={[
                  t(`schedule.dayType.${entry.day?.dayType ?? 'unset'}`),
                  ...entry.overrides.map((o) => t(`schedule.status.${o.action}`)),
                ].join(' · ')}
                onPress={() => openSheet(entry.date)}
                trailing={
                  <Button
                    variant="secondary"
                    accessibleName={t('schedule.changeShortNamed', { day: t(weekdayKey(entry.weekday)) })}
                    onPress={() => openSheet(entry.date)}
                  >
                    {t('schedule.changeShort')}
                  </Button>
                }
              />
              {entry.overrides.map((o) => (
                <div key={o.action} className="strength__override">
                  <span className="strength__badge">
                    <Icon name="info" />
                    {t('schedule.override.thisWeek')}
                  </span>
                  <Button
                    variant="text"
                    icon="close"
                    accessibleName={t('schedule.override.dropNamed', {
                      status: t(`schedule.status.${o.action}`),
                      day: t(weekdayKey(entry.weekday)),
                    })}
                    onPress={() => void removeOverride(o)}
                  >
                    {t('schedule.override.drop')}
                  </Button>
                </div>
              ))}
            </li>
          ))}
        </ul>
      ) : null}
      <BottomSheet
        open={sheet !== null}
        title={
          sheetDay
            ? t('schedule.sheet.title', {
                day: inSentence(t(weekdayKey(sheetDay.weekday))),
                date: formatCivilDate(sheetDay.date, 'dayMonth'),
              })
            : t('schedule.title')
        }
        onClose={() => setSheet(null)}
        footer={
          <Button
            variant="primary"
            busy={saving}
            onPress={() =>
              schedule !== 'loading' && schedule !== 'failed' && sheet && void saveOverride(sheet, schedule)
            }
          >
            {t('schedule.sheet.save')}
          </Button>
        }
      >
        {sheetDay ? (
          <>
            <h3 id={dayHeadingId(sheetDay.date)} tabIndex={-1} className="visually-hidden">
              {t(weekdayKey(sheetDay.weekday))}
            </h3>
            <ChoiceGroup<DayType>
              legend={t('schedule.dayType.legend', { day: inSentence(t(weekdayKey(sheetDay.weekday))) })}
              appearance="radios"
              value={sheetDay.day?.dayType ?? null}
              options={DAY_TYPES.map((type) => ({
                value: type,
                label: t(`schedule.dayType.${type}`),
                preview: <span className="schedule__dot" data-daytype={type} />,
              }))}
              onChange={(type) => void saveDay(sheetDay, type)}
            />
            {sheetDay.overrides.map((o) => (
              <div key={o.action}>
                <p>
                  {t('schedule.override.on', {
                    day: t(weekdayKey(sheetDay.weekday)),
                    status: inSentence(t(`schedule.status.${o.action}`)),
                  })}
                </p>
                <Button variant="text" onPress={() => void removeOverride(o)}>
                  {tScheduleRemove('schedule.override.remove', {
                    action: t(`schedule.action.${o.action}`),
                    day: inSentence(t(weekdayKey(sheetDay.weekday))),
                  })}
                </Button>
              </div>
            ))}
          </>
        ) : null}
        <p>{t('schedule.sheet.note')}</p>
        <ChoiceGroup<OverrideAction>
          legend={t('schedule.sheet.legend')}
          appearance="segmented"
          value={sheet?.action ?? null}
          options={OVERRIDE_ACTIONS.map((action) => ({ value: action, label: t(`schedule.action.${action}`) }))}
          onChange={(action) => sheet && setSheet({ ...sheet, action })}
        />
        <Problem text={problem} />
        {saveStatus}
      </BottomSheet>
    </section>
  );
}
