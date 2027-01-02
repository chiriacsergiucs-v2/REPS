// SCR-114 Share a day or meal as an image on the phone (Task 909; web: food/ui/StoryScreen.tsx; F-137): the picture of one
// journal date, or of one entry of it, showing what the person chose, captured on this device and handed to the share
// sheet as a file. Food names are left out until the person saves a choice; a saved choice wins (owner decision
// 2026-12-23). Only the chosen field names are saved; no image and no journal value leaves the device through the app
// (QG-08, EN-5). Nothing is drawn before the saved choice is read, so an excluded field never shows. The preview is the
// picture itself, so an excluded field is not in it. There is no separate download: the share sheet saves the file.
import {
  createStoryController,
  dayStory,
  foodData,
  foodMealSlots,
  foodStorySettings,
  mealStory,
  STORY_FIELDS,
  type DayMacros,
  type FoodDay,
  type MealSlot,
  type StoryContent,
  type StoryField,
  type StorySettings,
} from '@reps/domain-food';
import { formatCivilDate, t } from '@reps/i18n';
import { storyFoodEnergy, storyLine } from '@reps/app-core/food';
import { tStory } from '@reps/i18n/w2food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { router } from 'expo-router';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  ChoiceGroup,
  ErrorCaption,
  Screen,
  Stepper,
  useTheme,
} from '@reps/ui-native';
import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { sharePicture } from '../../platform/picture.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { baseCommandMessage } from './forms.ts';
import { energyText, entryName } from './shared.ts';

/** The fields each variant can carry (`dayStory`, `mealStory`). */
const FIELDS: Record<StoryContent['kind'], ReadonlyArray<StoryField>> = {
  day: STORY_FIELDS.filter((field) => field !== 'portion'),
  meal: ['date', 'food_names', 'energy', 'portion'],
};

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
      const [day, macros, settings, slots] = await Promise.all([
        foodData.getFoodDay({ date, accountId }),
        foodData.getDayMacros({ date, accountId }),
        foodStorySettings.getStorySettings({ accountId }),
        foodMealSlots.listMealSlots({ accountId }),
      ]);
      if (!day.ok) return day;
      if (!macros.ok) return macros;
      if (!settings.ok) return settings;
      if (!slots.ok) return slots;
      return ok({ day: day.value, macros: macros.value, settings: settings.value, slots: slots.value });
    },
    { key: `${accountId}|story|${date}`, onUnauthenticated: strengthRoutes.signIn },
  );

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tStory('food.story.screenTitle')}
      </AppText>
      <Card>
        <Stepper
          value={formatCivilDate(date, 'long')}
          previousLabel={t('date.prevDay')}
          nextLabel={t('date.nextDay')}
          onPrevious={() => router.setParams({ date: addDays(date, -1) })}
          onNext={() => router.setParams({ date: addDays(date, 1) })}
        />
      </Card>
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
          slots={load.value.slots}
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
  slots: ReadonlyArray<MealSlot>;
};

/** The words of why the choice is not saved. */
const problemText = (problem: { kind: string }): string =>
  [t(baseCommandMessage(problem) ?? 'error.generic'), tStory('food.story.notSaved')].join(' ');

function Story({ accountId, online, day, macros, initial, slots }: StoryProps) {
  const [kind, setKind] = useState<StoryContent['kind']>('day');
  const [entryId, setEntryId] = useState<Uuid | null>(null);
  const [controller] = useState(() => createStoryController({ accountId, storySettings: foodStorySettings }, initial));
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
      <Card>
        <ChoiceGroup
          layout="segmented"
          legend={tStory('food.story.kind')}
          value={kind}
          options={[
            { value: 'day', label: tStory('food.story.kind.day') },
            { value: 'meal', label: tStory('food.story.kind.meal') },
          ]}
          onChange={setKind}
        />
      </Card>
      {kind === 'meal' && entry ? (
        <Card>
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
        </Card>
      ) : null}
      <Card title={tStory('food.story.fields')}>
        {FIELDS[kind].map((field) => (
          <Checkbox
            key={field}
            label={tStory(`food.story.field.${field}`)}
            checked={!excluded.includes(field)}
            onChange={(shown) => controller.toggle(field, shown, online)}
          />
        ))}
      </Card>
      <Picture content={content} />
      {problem ? (
        <View accessible accessibilityRole="alert">
          <ErrorCaption text={problemText(problem)} />
        </View>
      ) : null}
      {changed ? <AppText accessibilityLiveRegion="polite">{tStory('food.story.changed')}</AppText> : null}
    </>
  );
}

/** The preview, which is the picture, and its share action. */
function Picture({ content }: { content: StoryContent }) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const picture = useRef<ComponentRef<typeof View>>(null);
  const sharing = useRef(false);
  const title = tStory(content.kind === 'day' ? 'food.story.dayTitle' : 'food.story.mealTitle');
  const lines = content.items.map((item) => [storyLine(item), storyFoodEnergy(item)].filter(Boolean).join(' '));
  const text = [title, ...lines].join(', ');
  const date = content.items.find((item) => item.field === 'date');
  const energies = content.items.filter((item) => item.field === 'energy');
  const names = content.items.filter((item) => item.field === 'food_names');
  const others = content.items.filter((item) => !['date', 'energy', 'food_names'].includes(item.field));
  const dots = [theme.colors.brand, theme.colors.fresh, theme.colors.accent];
  const pill = {
    paddingVertical: theme.spacing.space1,
    paddingHorizontal: theme.spacing.space2 + theme.spacing.space1,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface200,
  };
  const box = {
    padding: theme.spacing.space4,
    gap: theme.spacing.space2,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface200,
  };
  // The picture is 4 by 5 unless its lines need more room.
  const framed = lines.length * fontScale <= 11;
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
      {/* As wide as a phone at most, so the picture keeps its size on an unfolded iPhone Duo (Task 1056). The limit is on
          the parent: on the picture itself the height would follow the width before the limit. */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.space2 }}>
        <AppText variant="caption" color="muted">
          {tStory('food.story.previewTitle')}
        </AppText>
        {framed ? (
          <AppText variant="caption" color="focus">
            {tStory('food.story.format')}
          </AppText>
        ) : null}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={tStory('food.story.preview', { content: text })}
        style={{ width: '100%', maxWidth: 440, alignSelf: 'center' }}
      >
        <View
          ref={picture}
          collapsable={false}
          style={{
            // The drawn format, 4 by 5; it grows when the lines need more room, nothing is cut.
            aspectRatio: framed ? 4 / 5 : undefined,
            backgroundColor: theme.colors.surface100,
            padding: theme.spacing.space6,
            gap: theme.spacing.space4,
            width: '100%',
          }}
        >
          {/* The brand wash behind the cards. */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: theme.colors.brand,
              opacity: 0.14,
            }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.space2 }}>
            <View style={pill}>
              <AppText weight="700" color="focus">
                {t('shell.wordmark')}
              </AppText>
            </View>
            {date ? (
              <View style={pill}>
                <AppText variant="caption" weight="700">
                  {storyLine(date)}
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText variant="title">{title}</AppText>
          {energies.length + others.length > 0 ? (
            <View style={box}>
              {energies.map((item) => (
                <View
                  key={item.unit}
                  style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}
                >
                  <AppText color="muted">{tStory('food.story.field.energy')}</AppText>
                  <AppText variant="title" color="focus">
                    {energyText(item.energy, item.unit)}
                  </AppText>
                </View>
              ))}
              {others.map((item, i) => (
                <AppText key={i}>{storyLine(item)}</AppText>
              ))}
            </View>
          ) : null}
          {names.length > 0 ? (
            <View style={box}>
              {names.map((item, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
                  <View
                    style={{
                      width: theme.spacing.space2,
                      height: theme.spacing.space2,
                      borderRadius: theme.radius.pill,
                      backgroundColor: dots[i % dots.length],
                    }}
                  />
                  <View style={{ flex: 1 }}>
                    <AppText>{storyLine(item)}</AppText>
                  </View>
                  {storyFoodEnergy(item) ? (
                    <AppText variant="caption" color="muted" weight="600">
                      {storyFoodEnergy(item)}
                    </AppText>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </View>
      <Button icon="share" label={tStory('food.story.share')} onPress={() => void share()} />
      {failedText === text ? <AppText accessibilityRole="alert">{t('weekly.picture.failed')}</AppText> : null}
    </>
  );
}
