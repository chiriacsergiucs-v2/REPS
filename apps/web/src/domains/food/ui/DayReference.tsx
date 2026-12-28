// Vitamins, minerals and the EFSA reference values of the day (Task 933, under SCR-011): a disclosure that reads only when
// opened. Age and sex are optional, never preset, and stay on this device. A value nobody stated is unknown, never zero.
import { useEffect, useRef, useState, type ReactElement } from 'react';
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
import { ChoiceGroup, LoadingState, readFailureText, ReadError, TextField } from '../../../ui-kit/index.ts';
import type { FoodContext } from './shared.ts';
import './food.css';

type Props = { date: CivilDate; accountId: AccountId; entries: readonly FoodEntry[]; reloadKey: number };

function Lines({ lines }: { lines: ReferenceLine[] }): ReactElement {
  return (
    <ul className="food__list">
      {lines.map((line) => (
        <li key={line.key} className="food__entry food__entry--stacked">
          <span className="food__entry-text">{line.total}</span>
          {line.notes.map((note) => (
            <span key={note} className="food__meta">
              {note}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

function Body({ date, accountId, entries, reloadKey }: Props): ReactElement {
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

  const view = load?.key === key ? load : null;
  const day = view?.day;
  const micro = day ? microTotalLines(day, profile) : [];
  return (
    <div className="food">
      <TextField
        label={tFoodExtras('food.drv.age')}
        value={age}
        onChange={onAge}
        inputMode="numeric"
        {...(age.trim() && parseAge(age) === null ? { error: tFoodExtras('food.drv.ageInvalid') } : {})}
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
      <p className="food__meta">{tFoodExtras('food.drv.deviceOnly')}</p>
      <p className="food__meta" role="status">
        {notSaved ? tFoodExtras('food.drv.notSaved') : null}
      </p>
      {view === null ? <LoadingState rows={2} /> : null}
      {view?.error ? (
        <ReadError
          text={readFailureText(view.error)}
          onRetry={() => {
            setLoad(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {day ? (
        <>
          {profile.age === null ? <p className="food__meta">{tFoodExtras('food.drv.needAge')}</p> : null}
          <h2>{tFoodExtras('food.drv.compare')}</h2>
          <Lines lines={comparisonLines(day, profile, entries.length)} />
          <p className="food__meta">{tFoodExtras('food.drv.scope')}</p>
          <p className="food__meta">{tFoodExtras('food.drv.source')}</p>
          <h2>{tFoodExtras('food.drv.micro')}</h2>
          {micro.length ? <Lines lines={micro} /> : <p>{tFoodExtras('food.drv.microNone')}</p>}
          <p className="food__meta">{tFoodExtras('food.drv.microCoverage')}</p>
          <p className="food__meta">{tFoodExtras('food.drv.microSource')}</p>
        </>
      ) : null}
    </div>
  );
}

export function DayReference(
  props: FoodContext & { date: CivilDate; entries: readonly FoodEntry[]; reloadKey: number },
): ReactElement | null {
  const [opened, setOpened] = useState(false);
  if (props.entries.length === 0) return null;
  return (
    <details onToggle={(event) => setOpened(event.currentTarget.open)}>
      <summary>{tFoodExtras('food.drv.title')}</summary>
      {opened ? <Body key={[props.accountId, props.date].join()} {...props} /> : null}
    </details>
  );
}
