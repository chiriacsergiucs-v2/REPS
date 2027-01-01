// SCR-114 Share a day or meal as an image (Task 473, PT-1011; F-137): the picture of one journal date, or of one entry
// of it, drawn on this device from what the person chose to show, handed to the share sheet where the browser allows a
// file, with a download beside it. Food names are left out until the person saves a choice; a saved choice wins (owner
// decision 2026-12-23). Only the chosen field names are saved; no image and no journal value leaves the device or
// enters a URL (QG-08, EN-5). Nothing is drawn before the saved choice is read, so an excluded field never shows.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import { t } from '@reps/i18n';
import { tStory } from '@reps/i18n/w2food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { dayStory, mealStory, STORY_FIELDS, type StoryContent, type StoryField } from '@reps/domain-food/model';
import {
  createStoryController,
  type FoodMealSlots,
  type FoodStorySettings,
  type MealSlot,
  type StorySettings,
} from '@reps/domain-food';
import { canShareFile, downloadFile, pictureFile, shareFile } from '../../../platform/share-picture.ts';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  DateStepper,
  EmptyState,
  LoadingState,
  readFailureText,
  useLoad,
  ReadError,
} from '../../../ui-kit/index.ts';
import { drawStoryPicture, storyText, storyTitle, STORY_HEIGHT } from './story-picture.ts';
import { baseCommandMessage, energyText, entryName, type FoodContext } from './shared.ts';
import './food.css';

export interface StoryScreenProps extends FoodContext {
  storySettings: FoodStorySettings;
  /** Names the meal of each food line; without it the lines have no meal. */
  mealSlots?: FoodMealSlots;
  date: CivilDate;
  /** Opens the picture of another day; without it the day is not changed here. */
  onDate?: (date: CivilDate) => void;
  /** The share link of the chosen fields (F-026, Task 1025); absent while that feature is off. */
  LinkSlot?: ComponentType<{ excluded: ReadonlyArray<string> }>;
}

/** The fields each variant can carry (`dayStory`, `mealStory`). */
const FIELDS: Record<StoryContent['kind'], ReadonlyArray<StoryField>> = {
  day: STORY_FIELDS.filter((field) => field !== 'portion'),
  meal: ['date', 'food_names', 'energy', 'portion'],
};

export function StoryScreen(props: StoryScreenProps): ReactElement {
  const { data, storySettings, mealSlots, accountId, date } = props;

  useEffect(() => {
    document.title = `${tStory('food.story.screenTitle')} · ${t('shell.wordmark')}`;
  }, []);

  const read = useCallback(async () => {
    const [day, macros, settings, slots] = await Promise.all([
      data.getFoodDay({ date, accountId }),
      data.getDayMacros({ date, accountId }),
      storySettings.getStorySettings({ accountId }),
      mealSlots ? mealSlots.listMealSlots({ accountId }) : Promise.resolve(ok<MealSlot[]>([])),
    ]);
    if (!day.ok) return day;
    if (!macros.ok) return macros;
    if (!settings.ok) return settings;
    if (!slots.ok) return slots;
    return ok({ day: day.value, macros: macros.value, settings: settings.value, slots: slots.value });
  }, [data, storySettings, mealSlots, accountId, date]);
  const [load, reload] = useLoad(read);

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {tStory('food.story.screenTitle')}
      </h1>
      {load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {load.status === 'ready' && load.value.day.entries.length === 0 ? (
        <>
          <DayCard {...props} heading={tStory('food.story.entry')} />
          <EmptyState text={t('food.day.empty')} />
        </>
      ) : null}
      {load.status === 'ready' && load.value.day.entries.length > 0 ? (
        <Story {...props} {...load.value} initial={load.value.settings} />
      ) : null}
    </div>
  );
}

/** The card of the shared day, with the step to another one and, below it, the choice of the shared entry. */
function DayCard({
  date,
  today,
  onDate,
  heading,
  energy,
  children,
}: Pick<StoryScreenProps, 'date' | 'today' | 'onDate'> & {
  heading?: string;
  energy?: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <div className="card story__day">
      {heading ? <h2>{heading}</h2> : null}
      {onDate ? (
        <DateStepper
          mode="day"
          value={date}
          today={today}
          onChange={onDate}
          onPick={(raw) => {
            const picked = parseCivilDate(raw);
            if (picked.ok) onDate(picked.value);
          }}
        />
      ) : null}
      {energy ? <p className="story__energy">{energy}</p> : null}
      {children}
    </div>
  );
}

type StoryProps = StoryScreenProps & {
  day: Parameters<typeof dayStory>[0];
  macros: Parameters<typeof dayStory>[1];
  initial: StorySettings | null;
  slots: ReadonlyArray<MealSlot>;
};

/** The words of why the choice is not saved. */
const problemText = (problem: { kind: string }): string =>
  [t(baseCommandMessage(problem) ?? 'error.generic'), tStory('food.story.notSaved')].join(' ');

function Story(props: StoryProps): ReactElement {
  const { day, macros, slots, initial, storySettings, accountId, online, LinkSlot } = props;
  const [kind, setKind] = useState<StoryContent['kind']>('day');
  const [entryId, setEntryId] = useState<Uuid | null>(null);
  const [controller] = useState(() => createStoryController({ accountId, storySettings }, initial));
  const { excluded, saving, problem, changed } = useSyncExternalStore(controller.subscribe, controller.getSnapshot);

  // A newer saved choice read on focus, taken over before the screen is painted; after a save when one was running.
  useLayoutEffect(() => controller.refresh(initial), [controller, initial, saving]);

  const entry = day.entries.find((e) => e.id === entryId) ?? day.entries[0];
  const content = useMemo(
    () => (kind === 'meal' && entry ? mealStory(entry, excluded, slots) : dayStory(day, macros, excluded, slots)),
    [kind, entry, day, macros, excluded, slots],
  );

  return (
    <>
      <div className="card">
        <ChoiceGroup
          legend={tStory('food.story.kind')}
          value={kind}
          options={[
            { value: 'day', label: tStory('food.story.kind.day') },
            { value: 'meal', label: tStory('food.story.kind.meal') },
          ]}
          onChange={setKind}
        />
      </div>
      <DayCard
        {...props}
        {...(kind === 'day' ? { heading: tStory('food.story.entry') } : {})}
        energy={day.totals.lines
          .filter((line) => line.entryCount > 0)
          .map((line) => energyText(line.totalUnrounded, line.unit))
          .join(' · ')}
      >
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
      </DayCard>
      <div className="card">
        <fieldset className="food__fields story__fields">
          <legend className="field__label">{tStory('food.story.fields')}</legend>
          {FIELDS[kind].map((field) => (
            <Checkbox
              key={field}
              label={tStory(`food.story.field.${field}`)}
              checked={!excluded.includes(field)}
              onChange={(shown) => controller.toggle(field, shown, online)}
            />
          ))}
        </fieldset>
      </div>
      <Picture content={content} />
      {problem ? (
        <p role="alert" className="field__error">
          {problemText(problem)}
        </p>
      ) : null}
      <p role="status">{changed ? tStory('food.story.changed') : null}</p>
      {LinkSlot ? <LinkSlot key={excluded.join()} excluded={excluded} /> : null}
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
  const [drawn, setDrawn] = useState<{ text: string; file: File | null; hd: boolean } | null>(null);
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
      if (live) setDrawn({ text: shown.text, file, hd: canvas?.height === STORY_HEIGHT });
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
      <div className="story__preview-head">
        <h2>{tStory('food.story.previewTitle')}</h2>
        {drawn?.text === text && drawn.hd ? <p className="food__meta">{tStory('food.story.format')}</p> : null}
      </div>
      <div ref={holder} role="img" aria-label={tStory('food.story.preview', { content: text })} />
      {failed ? <p role="alert">{tStory('food.story.unavailable')}</p> : null}
      {file && canShareFile(file) ? (
        <Button variant="primary" icon="share" onPress={() => void share(file)}>
          {tStory('food.story.share')}
        </Button>
      ) : null}
      {file ? (
        <Button variant="secondary" icon="download" onPress={() => download(file)}>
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
