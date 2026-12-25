// SCR-114 Share a day or meal as an image on the phone (Task 909; web: food/ui/StoryScreen.tsx; F-137): the picture of one
// journal date, or of one entry of it, showing what the person chose, captured on this device and handed to the share
// sheet as a file. Food names are left out until the person saves a choice; a saved choice wins (owner decision
// 2026-12-23). Only the chosen field names are saved; no image and no journal value leaves the device through the app
// (QG-08, EN-5). Nothing is drawn before the saved choice is read, so an excluded field never shows. The preview is the
// picture itself, so an excluded field is not in it. There is no separate download: the share sheet saves the file.
import {
  dayStory,
  foodData,
  foodStorySettings,
  formatAmount,
  mealStory,
  STORY_FIELDS,
  storyExclusions,
  type DayMacros,
  type FoodDay,
  type MacroKey,
  type StoryContent,
  type StoryField,
  type StoryItem,
  type StorySettings,
} from '@reps/domain-food';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { measuredAmount } from '@reps/i18n/food-keys';
import { tStory } from '@reps/i18n/w2food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Button, Checkbox, ChoiceGroup, Screen, useTheme } from '@reps/ui-native';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { sharePicture } from '../../platform/picture.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { withoutText } from './DaySections.tsx';
import { baseCommandMessage } from './forms.ts';
import { decimalText, energyText, entriesText, entryName } from './shared.ts';

/** The fields each variant can carry (`dayStory`, `mealStory`). */
const FIELDS: Record<StoryContent['kind'], ReadonlyArray<StoryField>> = {
  day: STORY_FIELDS.filter((field) => field !== 'portion'),
  meal: ['date', 'food_names', 'energy', 'portion'],
};

const MACRO_LINE_KEY = {
  carbohydrate: 'food.day.macros.carbohydrate',
  protein: 'food.day.macros.protein',
  fat: 'food.day.macros.fat',
} as const satisfies Record<MacroKey, string>;
const MACRO_NAME_KEY = {
  carbohydrate: 'nutrient.carbs',
  protein: 'nutrient.protein',
  fat: 'nutrient.fat',
} as const satisfies Record<MacroKey, string>;

/** The text of one item; a macro total some entries lack says so, an unknown one is never 0 (BR-008). */
function storyLine(item: StoryItem): string {
  switch (item.field) {
    case 'date':
      return formatCivilDate(item.date, 'long');
    case 'energy':
      return tStory('food.story.energy', { energy: energyText(item.energy, item.unit) });
    case 'entry_count':
      return entriesText(item.count);
    case 'food_names':
      return item.name ?? t('food.entry.unnamed');
    case 'portion':
      return tStory('food.story.portion', {
        portion: measuredAmount(decimalText(item.quantity), Number(item.quantity), item.measure),
      });
    default: {
      const { macro, total, entriesWithout } = item.line;
      if (total === null) return t('food.day.macros.unknown', { macro: t(MACRO_NAME_KEY[macro]) });
      const text = t(MACRO_LINE_KEY[macro], { amount: formatAmount(total) });
      return entriesWithout > 0
        ? `${text} (${t('food.day.macros.incomplete', { without: withoutText(entriesWithout) })})`
        : text;
    }
  }
}

export function StoryScreen({ date }: { date: CivilDate | null }) {
  const { accountId, online, today } = useJournalContext();
  if (accountId === null) return null;
  const shown = date ?? today;
  const key = [accountId, shown].join('|');
  return <Day key={key} accountId={accountId} online={online} date={shown} />;
}

function Day({ accountId, online, date }: { accountId: AccountId; online: boolean; date: CivilDate }) {
  const [load, reload] = useLoad(
    async () => {
      const [day, macros, settings] = await Promise.all([
        foodData.getFoodDay({ date, accountId }),
        foodData.getDayMacros({ date, accountId }),
        foodStorySettings.getStorySettings({ accountId }),
      ]);
      if (!day.ok) return day;
      if (!macros.ok) return macros;
      if (!settings.ok) return settings;
      return ok({ day: day.value, macros: macros.value, settings: settings.value });
    },
    { key: `${accountId}|story|${date}`, onUnauthenticated: strengthRoutes.signIn },
  );

  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tStory('food.story.screenTitle')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock text={readFailureText(load.error)} onRetry={reload} /> : null}
      {load.status === 'ready' && load.value.day.entries.length === 0 ? (
        <AppText color="muted">{t('food.day.empty')}</AppText>
      ) : null}
      {load.status === 'ready' && load.value.day.entries.length > 0 ? (
        <Story
          accountId={accountId}
          online={online}
          day={load.value.day}
          macros={load.value.macros}
          initial={load.value.settings}
        />
      ) : null}
    </Screen>
  );
}

type StoryProps = {
  accountId: AccountId;
  online: boolean;
  day: FoodDay;
  macros: DayMacros;
  initial: StorySettings | null;
};

/** Every field either choice leaves out: merging never puts an excluded field back into the picture. */
const union = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): ReadonlyArray<string> => [...new Set([...a, ...b])];
const sameFields = (a: ReadonlyArray<string>, b: ReadonlyArray<string> | null): boolean =>
  b !== null && a.length === b.length && a.every((field) => b.includes(field));

/** What the screen leaves out, the saved revision it knows, and whether that choice is known to be saved. */
type Choice = { excluded: ReadonlyArray<string>; revision: number | null; unsaved: boolean };

function Story({ accountId, online, day, macros, initial }: StoryProps) {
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
        const fresh = await foodStorySettings.getStorySettings({ accountId });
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
        (operationId) => foodStorySettings.saveStorySettings(input, { operationId, accountId }),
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
          layout="stack"
          legend={tStory('food.story.entry')}
          value={entry.id}
          options={day.entries.map((e) => ({
            value: e.id,
            label: [entryName(e), energyText(e.energyValue, e.energyUnit)].join(' · '),
          }))}
          onChange={setEntryId}
        />
      ) : null}
      <Picture content={content} />
      <AppText accessibilityRole="header">{tStory('food.story.fields')}</AppText>
      {FIELDS[kind].map((field) => (
        <Checkbox
          key={field}
          label={tStory(`food.story.field.${field}`)}
          checked={!excluded.includes(field)}
          onChange={(shown) => toggle(field, shown)}
        />
      ))}
      {message ? (
        <AppText accessibilityRole="alert">{[t(message), tStory('food.story.notSaved')].join(' ')}</AppText>
      ) : null}
      {note ? <AppText accessibilityLiveRegion="polite">{note}</AppText> : null}
    </>
  );
}

/** The preview, which is the picture, and its share action. */
function Picture({ content }: { content: StoryContent }) {
  const theme = useTheme();
  const picture = useRef<ComponentRef<typeof View>>(null);
  const sharing = useRef(false);
  const title = tStory(content.kind === 'day' ? 'food.story.dayTitle' : 'food.story.mealTitle');
  const lines = content.items.map(storyLine);
  const text = [title, ...lines].join(', ');
  // The failure belongs to the picture it was made from.
  const [failedText, setFailedText] = useState<string | null>(null);

  const share = async () => {
    if (sharing.current) return;
    sharing.current = true;
    setFailedText(null);
    if (!(await sharePicture(picture, 'reps'))) setFailedText(text);
    sharing.current = false;
  };

  return (
    <>
      <View accessible accessibilityRole="image" accessibilityLabel={tStory('food.story.preview', { content: text })}>
        <View
          ref={picture}
          collapsable={false}
          style={{
            // Story format, 9 by 16; it grows when the lines need more room, nothing is cut.
            aspectRatio: lines.length > 14 ? undefined : 9 / 16,
            backgroundColor: theme.colors.surface100,
            padding: theme.spacing.space6,
            gap: theme.spacing.space4,
          }}
        >
          <AppText variant="title">{title}</AppText>
          {lines.map((line, i) => (
            <AppText key={i}>{line}</AppText>
          ))}
        </View>
      </View>
      <Button label={tStory('food.story.share')} onPress={() => void share()} />
      {failedText === text ? <AppText accessibilityRole="alert">{t('weekly.picture.failed')}</AppText> : null}
    </>
  );
}
