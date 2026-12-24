// The chosen training place and its filter in the exercise picker (Task 294, F-052; SCR-110, SCR-024). The chosen place is
// a display preference: its id is kept per account on this device and never sent. The filter is `filterByEquipment` (Task
// 293): an exercise with no equipment tag is always shown. Injected by the app only when F-052 is enabled (T-201).
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { pluralText } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import type { AccountId } from '@reps/shared/ids';
import type { EquipmentTagServer } from '@reps/domain-strength/data';
import { filterByEquipment, type Exercise, type StrengthLocation } from '@reps/domain-strength/model';
import { trainingPlaceKey } from '../../../platform/device-preferences.ts';
import { ChoiceGroup } from '../../../ui-kit/index.ts';
import { Problem } from './shared.tsx';

export function readChosenPlace(accountId: AccountId): string | null {
  try {
    return window.localStorage.getItem(trainingPlaceKey(accountId));
  } catch {
    return null;
  }
}

export function saveChosenPlace(accountId: AccountId, id: string | null): void {
  try {
    if (id === null) window.localStorage.removeItem(trainingPlaceKey(accountId));
    else window.localStorage.setItem(trainingPlaceKey(accountId), id);
  } catch {
    // Storage unavailable: the choice holds for this visit only.
  }
}

/** The entry on the workouts screen (SCR-020). */
export function PlacesLink({ href }: { href: string }): ReactElement {
  return (
    <a className="link link--standalone" href={href}>
      {tPlaces('strength.location.title')}
    </a>
  );
}

interface PlaceChoiceProps {
  accountId: AccountId;
  onTags: (tags: ReadonlyArray<string> | null) => void;
}

export interface PlaceParts {
  /** The place choice of the picker; renders nothing while the person has no place. Tells the picker the place's tags. */
  Choice: ComponentType<PlaceChoiceProps>;
  filter(exercises: ReadonlyArray<Exercise>, tags: ReadonlyArray<string>): Exercise[];
  hiddenText(count: number): string;
}

const ALL = 'all';

export function placeParts(server: Pick<EquipmentTagServer, 'locations'>): PlaceParts {
  function Choice({ accountId, onTags }: PlaceChoiceProps): ReactElement | null {
    const [places, setPlaces] = useState<StrengthLocation[] | 'loading' | 'failed'>('loading');
    const [chosen, setChosen] = useState(() => readChosenPlace(accountId));
    useEffect(() => {
      let live = true;
      void server.locations().then((found) => {
        if (!live) return;
        setPlaces(found.ok ? found.value : 'failed');
        // A place that could not be read, or is gone, hides nothing.
        const place = found.ok ? found.value.find((p) => p.id === readChosenPlace(accountId)) : undefined;
        onTags(place?.equipmentTags ?? null);
      });
      return () => {
        live = false;
      };
    }, [accountId, onTags]);
    if (places === 'failed') return <Problem text={tPlaces('strength.location.loadFailed')} />;
    if (places === 'loading' || places.length === 0) return null;
    return (
      <ChoiceGroup
        legend={tPlaces('strength.location.legend')}
        appearance="radios"
        value={places.some((p) => p.id === chosen) ? (chosen ?? ALL) : ALL}
        options={[
          { value: ALL, label: tPlaces('strength.location.all') },
          ...places.map((p) => ({ value: p.id as string, label: p.name })),
        ]}
        onChange={(value) => {
          const next = value === ALL ? null : value;
          setChosen(next);
          saveChosenPlace(accountId, next);
          onTags(places.find((p) => p.id === next)?.equipmentTags ?? null);
        }}
      />
    );
  }
  return {
    Choice,
    filter: filterByEquipment,
    hiddenText: (count) => pluralText(tPlaces('strength.location.hidden', { n: String(count) }), count),
  };
}
