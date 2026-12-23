// SCR-114 Share a day or meal as an image (Task 473, PT-1011; F-137): the picture of one journal date, or of one entry
// of it, drawn on this device from what the person chose to show, handed to the share sheet where the browser allows a
// file, with a download beside it. Food names are left out until the person saves a choice; a saved choice wins (owner
// decision 2026-12-23). Only the chosen field names are saved; no image and no journal value leaves the device or
// enters a URL (QG-08, EN-5). Nothing is drawn before the saved choice is read, so an excluded field never shows.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { tStory } from '@reps/i18n/w2food';
import { pendingKey, runWithPending } from '@reps/backend';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  dayStory,
  mealStory,
  STORY_FIELDS,
  storyExclusions,
  type StoryContent,
  type StoryField,
} from '@reps/domain-food/model';
import type { FoodStorySettings, StorySettings } from '@reps/domain-food';
import { canShareFile, downloadFile, pictureFile, shareFile } from '../../../platform/share-picture.ts';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  EmptyState,
  LoadingState,
  readFailureText,
  useLoad,
} from '../../../ui-kit/index.ts';
import { drawStoryPicture, storyText, storyTitle } from './story-picture.ts';
import { baseCommandMessage, energyText, entryName, type FoodContext } from './shared.ts';
import './food.css';

export interface StoryScreenProps extends FoodContext {
  storySettings: FoodStorySettings;
  date: CivilDate;
}

/** The fields each variant can carry (`dayStory`, `mealStory`). */
const FIELDS: Record<StoryContent['kind'], ReadonlyArray<StoryField>> = {
  day: STORY_FIELDS.filter((field) => field !== 'portion'),
  meal: ['date', 'food_names', 'energy', 'portion'],
};

export function StoryScreen(props: StoryScreenProps): ReactElement {
  const { data, storySettings, accountId, date } = props;

  useEffect(() => {
    document.title = `${tStory('food.story.screenTitle')} · ${t('shell.wordmark')}`;
  }, []);

  const read = useCallback(async () => {
    const [day, macros, settings] = await Promise.all([
      data.getFoodDay({ date, accountId }),
      data.getDayMacros({ date, accountId }),
      storySettings.getStorySettings({ accountId }),
    ]);
    if (!day.ok) return day;
    if (!macros.ok) return macros;
    if (!settings.ok) return settings;
    return ok({ day: day.value, macros: macros.value, settings: settings.value });
  }, [data, storySettings, accountId, date]);
  const [load, reload] = useLoad(read);

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {tStory('food.story.screenTitle')}
      </h1>
      <a className="link link--standalone" href={props.nav.href(props.nav.day(date))}>
        {t('food.day.title')}
      </a>
      {load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {load.status === 'error' ? (
        <div>
          <p role="alert">{readFailureText(load.error)}</p>
          <Button variant="secondary" onPress={reload}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {load.status === 'ready' && load.value.day.entries.length === 0 ? (
        <EmptyState text={t('food.day.empty')} />
      ) : null}
      {load.status === 'ready' && load.value.day.entries.length > 0 ? (
        <Story {...props} {...load.value} initial={load.value.settings} />
      ) : null}
    </div>
  );
}

type StoryProps = StoryScreenProps & {
  day: Parameters<typeof dayStory>[0];
  macros: Parameters<typeof dayStory>[1];
  initial: StorySettings | null;
};

/** Every field either choice leaves out: merging never puts an excluded field back into the picture. */
const union = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): ReadonlyArray<string> => [...new Set([...a, ...b])];
const sameFields = (a: ReadonlyArray<string>, b: ReadonlyArray<string> | null): boolean =>
  b !== null && a.length === b.length && a.every((field) => b.includes(field));

/** What the screen leaves out, the saved revision it knows, and whether that choice is known to be saved. */
type Choice = { excluded: ReadonlyArray<string>; revision: number | null; unsaved: boolean };

function Story({ day, macros, initial, storySettings, accountId, online }: StoryProps): ReactElement {
  const [kind, setKind] = useState<StoryContent['kind']>('day');
  const [entryId, setEntryId] = useState<Uuid | null>(null);
  const [choice, setChoice] = useState<Choice>(() => ({
    excluded: storyExclusions(initial),
    revision: initial?.revision ?? null,
    unsaved: false,
  }));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const saving = useRef(false);
  const wanted = useRef<ReadonlyArray<string> | null>(null);
  // The choice of the last save that got no confirmation, to tell its own commit from a change made elsewhere.
  const attempted = useRef<ReadonlyArray<string> | null>(null);

  // A newer saved revision read on focus replaces the choice; a choice not known to be saved keeps its exclusions.
  if (!busy && initial && initial.revision > (choice.revision ?? 0)) {
    setChoice({
      excluded: choice.unsaved ? union(choice.excluded, initial.excludedFields) : initial.excludedFields,
      revision: initial.revision,
      unsaved: choice.unsaved,
    });
  }
  const { excluded } = choice;

  const entry = day.entries.find((e) => e.id === entryId) ?? day.entries[0];
  const content = useMemo(
    () => (kind === 'meal' && entry ? mealStory(entry, excluded) : dayStory(day, macros, excluded)),
    [kind, entry, day, macros, excluded],
  );

  // One save at a time, each on the revision the last one answered; a newer choice made meanwhile is sent after it.
  // After a save that was not confirmed the revision is read again first: it may have been committed.
  const save = async (next: ReadonlyArray<string>): Promise<void> => {
    wanted.current = next;
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    let { revision, unsaved: reread } = choice;
    const failed = (error: { kind: string }): void => {
      reread = true;
      setChoice((held) => ({ ...held, unsaved: true }));
      setMessage(baseCommandMessage(error) ?? 'error.generic');
    };
    while (wanted.current) {
      let sent: ReadonlyArray<string> = wanted.current;
      wanted.current = null;
      if (reread) {
        const fresh = await storySettings.getStorySettings({ accountId });
        if (!fresh.ok) {
          failed(fresh.error);
          continue;
        }
        const other = fresh.value;
        if (other && other.revision > (revision ?? 0) && !sameFields(other.excludedFields, attempted.current)) {
          sent = union(sent, other.excludedFields);
          const later = wanted.current as ReadonlyArray<string> | null;
          if (later) wanted.current = union(later, other.excludedFields);
          setChoice((held) => ({ ...held, excluded: union(held.excluded, other.excludedFields) }));
          setNote(tStory('food.story.changed'));
        }
        revision = other?.revision ?? null;
        reread = false;
      }
      const input = { excludedFields: sent, baseRevision: revision };
      const done = await runWithPending(
        pendingKey(accountId, 'discovery_save_story_settings', accountId, 'save'),
        input,
        (operationId) => storySettings.saveStorySettings(input, { operationId, accountId }),
      );
      if (done.ok) {
        revision = done.value.revision;
        attempted.current = null;
        setChoice((held) => ({ ...held, revision: done.value.revision, unsaved: false }));
        setMessage(null);
      } else if (done.error.kind === 'stale_revision') {
        const { current } = done.error;
        const merged = union(union(current.excludedFields, sent), wanted.current ?? []);
        wanted.current = sameFields(merged, current.excludedFields) ? null : merged;
        revision = done.error.currentRevision;
        setChoice({ excluded: merged, revision, unsaved: wanted.current !== null });
        setMessage(null);
        setNote(tStory('food.story.changed'));
      } else {
        attempted.current = sent;
        failed(done.error);
      }
    }
    saving.current = false;
    setBusy(false);
  };

  const toggle = (field: StoryField, shown: boolean): void => {
    const next = shown ? excluded.filter((f) => f !== field) : [...excluded, field];
    setChoice((held) => ({ ...held, excluded: next, unsaved: held.unsaved || !online }));
    setNote(null);
    if (!online && !saving.current) setMessage('error.offlineWrite');
    else void save(next);
  };

  return (
    <>
      <ChoiceGroup
        legend={tStory('food.story.kind')}
        value={kind}
        options={[
          { value: 'day', label: tStory('food.story.kind.day') },
          { value: 'meal', label: tStory('food.story.kind.meal') },
        ]}
        onChange={setKind}
      />
      {kind === 'meal' && entry ? (
        <ChoiceGroup
          appearance="radios"
          legend={tStory('food.story.entry')}
          value={entry.id}
          options={day.entries.map((e) => ({
            value: e.id,
            label: `${entryName(e)} · ${energyText(e.energyValue, e.energyUnit)}`,
          }))}
          onChange={setEntryId}
        />
      ) : null}
      <Picture content={content} />
      <fieldset className="food__fields">
        <legend className="field__label">{tStory('food.story.fields')}</legend>
        {FIELDS[kind].map((field) => (
          <Checkbox
            key={field}
            label={tStory(`food.story.field.${field}`)}
            checked={!excluded.includes(field)}
            onChange={(shown) => toggle(field, shown)}
          />
        ))}
      </fieldset>
      {message ? (
        <p role="alert" className="field__error">
          {t(message)} {tStory('food.story.notSaved')}
        </p>
      ) : null}
      <p role="status">{note}</p>
    </>
  );
}

/** The preview and its two actions. The file is made when the picture is drawn, so sharing starts within the press. */
function Picture({ content }: { content: StoryContent }): ReactElement {
  const holder = useRef<HTMLDivElement>(null);
  // A read that answers the same values (on focus) keeps the picture, its file and the last answer.
  const text = storyText(content);
  const [shown, setShown] = useState({ text, content });
  if (shown.text !== text) setShown({ text, content });
  const [drawn, setDrawn] = useState<{ text: string; file: File | null } | null>(null);
  // The last action's answer belongs to the picture it was made from.
  const [answer, setAnswer] = useState<{ text: string; message: string } | null>(null);
  const sharing = useRef(false);

  useEffect(() => {
    let live = true;
    const canvas = drawStoryPicture(shown.content);
    if (canvas) {
      canvas.className = 'food__story';
      canvas.setAttribute('aria-hidden', 'true');
      holder.current?.replaceChildren(canvas);
    }
    void (canvas ? pictureFile(canvas, 'reps') : Promise.resolve(null)).then((file) => {
      if (live) setDrawn({ text: shown.text, file });
    });
    return () => {
      live = false;
    };
  }, [shown]);

  // Only the file of the picture on screen is offered: never one drawn before a field was left out.
  const file = drawn?.text === text ? drawn.file : null;
  const failed = drawn?.text === text && drawn.file === null;

  const download = (picture: File): void => {
    downloadFile(picture);
    setAnswer({ text, message: tStory('food.story.downloaded') });
  };
  const share = async (picture: File): Promise<void> => {
    // A second press while the sheet is open would be refused by the browser and read as a failure.
    if (sharing.current) return;
    sharing.current = true;
    setAnswer(null);
    const result = await shareFile(picture, storyTitle(content));
    sharing.current = false;
    if (result === 'failed') setAnswer({ text, message: tStory('food.story.shareFailed') });
  };

  return (
    <>
      <div ref={holder} role="img" aria-label={tStory('food.story.preview', { content: text })} />
      {failed ? <p role="alert">{tStory('food.story.unavailable')}</p> : null}
      {file && canShareFile(file) ? (
        <Button variant="primary" onPress={() => void share(file)}>
          {tStory('food.story.share')}
        </Button>
      ) : null}
      {file ? (
        <Button variant="secondary" onPress={() => download(file)}>
          {tStory('food.story.download')}
        </Button>
      ) : null}
      <p role="status">{answer?.text === text ? answer.message : null}</p>
    </>
  );
}

/** The entry point of the day view (passed to FoodDayScreen only when the feature is enabled). */
export function StoryLink({ href }: { href: string }): ReactElement {
  return (
    <a className="link link--standalone" href={href}>
      {tStory('food.story.open')}
    </a>
  );
}
