// Vitamins, minerals and the EFSA reference values of the day (Task 933), as apps/web/src/domains/food/ui/DayReference.tsx.
// Read only when opened; age and sex are optional, never preset, and stay on this device.
import {
  comparisonLines,
  entriesSignature,
  microTotalLines,
  readDayReference,
  referenceCache,
  type DayReference as Day,
  type ReferenceLine,
} from '@reps/app-core/food-reference';
import {
  foodReferenceReads,
  parseAge,
  type FoodEntry,
  type ReferenceProfile,
  type ReferenceSex,
} from '@reps/domain-food';
import { tFoodExtras } from '@reps/i18n/food-extras';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, ChoiceGroup, Surface, TextButton, TextField, useTheme } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';

type Props = { date: CivilDate; accountId: AccountId; entries: readonly FoodEntry[]; reloadKey: number };

function Lines({ lines }: { lines: ReferenceLine[] }) {
  return lines.map((line) => (
    <View key={line.key}>
      <AppText>{line.total}</AppText>
      {line.notes.map((note) => (
        <AppText key={note} variant="caption" color="muted">
          {note}
        </AppText>
      ))}
    </View>
  ));
}

function Note({ text }: { text: string }) {
  return (
    <AppText variant="caption" color="muted">
      {text}
    </AppText>
  );
}

function Body({ date, accountId, entries, reloadKey }: Props) {
  const theme = useTheme();
  const [profile, setProfile] = useState<ReferenceProfile>({ age: null, sex: null });
  const [age, setAge] = useState('');
  const [notSaved, setNotSaved] = useState(false);
  // "Nu aleg" is kept as no sex; this only shows that the person picked it, so nothing is preset.
  const [declined, setDeclined] = useState(false);
  const edited = useRef(false);
  const [cache] = useState(referenceCache);
  const [load, setLoad] = useState<{ key: string; day?: Day; error?: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${accountId}:${date}:${entriesSignature(entries)}`;

  useEffect(() => {
    let live = true;
    // A record that cannot be read leaves both unchosen; nothing is assumed.
    void foodReferenceReads.readProfile(accountId).then((found) => {
      // What the person already changed wins over a late read.
      if (!live || !found.ok || edited.current) return;
      setProfile(found.value);
      setAge(found.value.age === null ? '' : String(found.value.age));
    });
    return () => {
      live = false;
    };
  }, [accountId]);

  useEffect(() => {
    let live = true;
    void readDayReference({ date, accountId, entries }, cache).then((result) => {
      if (!live) return;
      setLoad(result.ok ? { key, day: result.value } : { key, error: result.error });
    });
    return () => {
      live = false;
    };
    // `key` stands for the date, the account and the entries.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reloadKey, attempt]);

  const choose = (next: ReferenceProfile) => {
    edited.current = true;
    setProfile(next);
    void foodReferenceReads.saveProfile(accountId, next).then((saved) => setNotSaved(!saved.ok));
  };
  const onAge = (text: string) => {
    setAge(text);
    // An age that cannot be read counts as not chosen; the typed text stays.
    choose({ ...profile, age: parseAge(text) });
  };

  useEffect(() => {
    if (notSaved) AccessibilityInfo.announceForAccessibility(tFoodExtras('food.drv.notSaved'));
  }, [notSaved]);

  const view = load?.key === key ? load : null;
  const day = view?.day;
  const micro = day ? microTotalLines(day, profile) : [];
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <TextField
        label={tFoodExtras('food.drv.age')}
        value={age}
        onChangeText={onAge}
        keyboardType="number-pad"
        {...(age.trim() && parseAge(age) === null ? { errorText: tFoodExtras('food.drv.ageInvalid') } : {})}
      />
      <ChoiceGroup<ReferenceSex | 'none'>
        legend={tFoodExtras('food.drv.sex')}
        value={profile.sex ?? (declined ? 'none' : null)}
        options={[
          { value: 'female', label: tFoodExtras('food.drv.female') },
          { value: 'male', label: tFoodExtras('food.drv.male') },
          { value: 'none', label: tFoodExtras('food.drv.sexNone') },
        ]}
        onChange={(sex) => {
          setDeclined(sex === 'none');
          choose({ ...profile, sex: sex === 'none' ? null : sex });
        }}
      />
      <Note text={tFoodExtras('food.drv.deviceOnly')} />
      {notSaved ? <Note text={tFoodExtras('food.drv.notSaved')} /> : null}
      {view === null ? <LoadingLine /> : null}
      {view?.error ? (
        <RetryBlock
          error={view.error}
          onRetry={() => {
            setLoad(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {day ? (
        <>
          {profile.age === null ? <Note text={tFoodExtras('food.drv.needAge')} /> : null}
          <AppText accessibilityRole="header">{tFoodExtras('food.drv.compare')}</AppText>
          <Lines lines={comparisonLines(day, profile, entries.length)} />
          <Note text={tFoodExtras('food.drv.scope')} />
          <Note text={tFoodExtras('food.drv.source')} />
          <AppText accessibilityRole="header">{tFoodExtras('food.drv.micro')}</AppText>
          {micro.length ? <Lines lines={micro} /> : <AppText>{tFoodExtras('food.drv.microNone')}</AppText>}
          <Note text={tFoodExtras('food.drv.microCoverage')} />
          <Note text={tFoodExtras('food.drv.microSource')} />
        </>
      ) : null}
    </View>
  );
}

export function DayReference(props: Props) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  if (props.entries.length === 0) return null;
  return (
    <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
      <TextButton
        label={tFoodExtras(expanded ? 'food.drv.hide' : 'food.drv.title')}
        expanded={expanded}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded ? <Body key={[props.accountId, props.date].join()} {...props} /> : null}
    </Surface>
  );
}
