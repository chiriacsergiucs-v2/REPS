// SCR-110 Training places and equipment (Task 294, F-052; drawing UI-186; C-ST-35, C-ST-46): the person's places, the one
// chosen on this device, and its equipment tags. Pressing the chosen place again clears the choice. Tags are free text and
// none is offered (Question 18). A stale answer reloads the places and says so (BR-020). Owner-only, no trainer path.
// A place can be renamed, and deleted after a confirmation (its saved weights go with it).
// Not here: the equipment an exercise needs (C-ST-47) has no drawing.
import { useCallback, useEffect, useId, useRef, useState, type ReactElement } from 'react';
import type { CommandError } from '@reps/backend';
import { pluralText, t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import type { EquipmentTagServer } from '@reps/domain-strength/data';
import type { StrengthError, StrengthLocation } from '@reps/domain-strength/model';
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Icon,
  LoadingState,
  TextField,
  useDocumentTitle,
  useFocusAfterRemoval,
  useFocusRefusal,
  useFocusWhenLost,
  useToast,
  HeroImage,
  useLeaveGuard,
  afterDialogClosed,
  DiscardConfirm,
} from '../../../ui-kit/index.ts';
import { readChosenPlace, saveChosenPlace } from './places.tsx';
import { commandText, Problem, sendOnce, type StrengthContext } from './shared.tsx';
import './strength.css';

export type PlacesServer = Pick<
  EquipmentTagServer,
  'locations' | 'createLocation' | 'setLocationEquipment' | 'renameLocation' | 'deleteLocation'
>;

/** One text typed in a dialog; `onSave` answers the message of a refusal, or null when it is saved. */
function TextDialog(props: {
  title: string;
  label: string;
  initial?: string;
  onSave: (text: string) => Promise<string | null>;
  onClose: () => void;
}): ReactElement {
  const { title, label, initial = '', onSave, onClose } = props;
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [box, refused] = useFocusRefusal<HTMLFormElement>();
  const formId = useId();
  const refuse = (message: string) => {
    setError(message);
    refused();
  };
  const save = async () => {
    if (text.trim() === '') return refuse(tPlaces('strength.location.required'));
    setBusy(true);
    const refusal = await onSave(text.trim());
    setBusy(false);
    if (refusal === null) onClose();
    else refuse(refusal);
  };
  return (
    <Dialog
      title={title}
      open
      dirty={text.trim() !== initial}
      onClose={onClose}
      footer={
        <Button variant="primary" busy={busy} type="submit" form={formId}>
          {t('action.save')}
        </Button>
      }
    >
      <form
        id={formId}
        ref={box}
        style={{ display: 'contents' }}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <TextField
          label={label}
          value={text}
          onChange={(next) => (setText(next), setError(null))}
          {...(error ? { error } : {})}
        />
      </form>
    </Dialog>
  );
}

/** The drawn inline form: one field and its button, in its own card. */
function AddForm(props: {
  label: string;
  button: string;
  /** Without its own card, inside a section that is one. */
  bare?: boolean;
  onSave: (text: string) => Promise<string | null>;
}) {
  const { label, button, bare = false, onSave } = props;
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [box, refused] = useFocusRefusal<HTMLFormElement>();
  // A typed name is not lost by leaving the screen: the person is asked first (G-051).
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const release = useLeaveGuard(text.trim() !== '', (proceed) => setLeaving(() => proceed));
  const refuse = (message: string) => {
    setError(message);
    refused();
  };
  const save = async () => {
    if (busy) return;
    if (text.trim() === '') return refuse(tPlaces('strength.location.required'));
    setBusy(true);
    const refusal = await onSave(text.trim());
    setBusy(false);
    if (refusal !== null) return refuse(refusal);
    setText('');
    setError(null);
  };
  return (
    <form
      ref={box}
      className={bare ? 'strength__pane' : 'strength__card'}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <TextField
        label={label}
        value={text}
        onChange={(next) => (setText(next), setError(null))}
        {...(error ? { error } : {})}
      />
      <Button variant="primary" busy={busy} type="submit">
        {button}
      </Button>
      <DiscardConfirm
        open={leaving !== null}
        onKeep={() => setLeaving(null)}
        onDiscard={() => {
          const proceed = leaving;
          setLeaving(null);
          if (proceed)
            afterDialogClosed(() => {
              release();
              proceed();
            });
        }}
      />
    </form>
  );
}

export function PlacesScreen({ ctx, server }: { ctx: StrengthContext; server: PlacesServer }): ReactElement {
  const { accountId, sessionEnded } = ctx;
  const toast = useToast();
  useDocumentTitle(tPlaces('strength.location.title'));
  const [places, setPlaces] = useState<StrengthLocation[] | 'loading' | 'failed'>('loading');
  const [chosenId, setChosenId] = useState(() => readChosenPlace(accountId));
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<StrengthLocation | null>(null);
  const [removing, setRemoving] = useState<StrengthLocation | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The places as last drawn, for the undo of a removed tag (its toast outlives the render that showed it).
  const latest = useRef(places);
  useEffect(() => {
    latest.current = places;
  });
  const equipmentHeading = useRef<HTMLHeadingElement>(null);
  const watchRemoval = useFocusAfterRemoval();
  // A successful retry removes its button: the screen's title takes the focus.
  useFocusWhenLost(places === 'loading' ? null : places === 'failed', () =>
    document.querySelector<HTMLElement>('main h1'),
  );

  const load = useCallback(async () => {
    const found = await server.locations();
    setPlaces(found.ok ? found.value : 'failed');
  }, [server]);
  useEffect(() => {
    let live = true;
    void server.locations().then((found) => live && setPlaces(found.ok ? found.value : 'failed'));
    return () => {
      live = false;
    };
  }, [server]);

  const chosen = Array.isArray(places) ? places.find((p) => p.id === chosenId) : undefined;
  const choose = (id: string | null) => {
    setProblem(null);
    setChosenId(id);
    saveChosenPlace(accountId, id);
  };

  const refusal = async (error: CommandError<StrengthError>): Promise<string> => {
    if (error.kind === 'unauthenticated') sessionEnded();
    if (error.kind === 'invalid' && error.code === 'too_long') return tPlaces('strength.location.tooLong');
    if (error.kind === 'stale_revision' || error.kind === 'not_found') {
      await load();
      return tPlaces('strength.location.stale');
    }
    return commandText(error);
  };

  const create = async (name: string): Promise<string | null> => {
    const done = await sendOnce(accountId, 'createLocation', name, (o) => server.createLocation(name, o));
    if (!done.ok) return refusal(done.error);
    const { location, created } = done.value;
    if (!created) toast.show({ text: tPlaces('strength.location.exists', { name: location.name }), tone: 'info' });
    await load();
    choose(location.id);
    return null;
  };

  const rename = async (place: StrengthLocation, name: string): Promise<string | null> => {
    const input = { locationId: place.id, baseRevision: place.revision, name };
    const done = await sendOnce(accountId, 'renameLocation', input, (o) => server.renameLocation(input, o));
    if (!done.ok) {
      // The database refuses a name another place of the person already has.
      if (done.error.kind === 'invalid' && String(done.error.code) === 'duplicate')
        return tPlaces('strength.location.exists', { name });
      return refusal(done.error);
    }
    await load();
    return null;
  };

  const remove = async (place: StrengthLocation) => {
    setRemoving(null);
    const input = { locationId: place.id, baseRevision: place.revision };
    const done = await sendOnce(accountId, 'deleteLocation', input, (o) => server.deleteLocation(input, o));
    if (!done.ok) return setProblem(await refusal(done.error));
    setProblem(null);
    if (chosenId === place.id) choose(null);
    await load();
    toast.show({ text: tPlaces('strength.location.deleted'), tone: 'ok' });
  };

  /** Saves the tags; `saved` shows the success toast. Answers the message of a refusal, or null. */
  const saveTags = async (
    place: StrengthLocation,
    tags: string[],
    saved: () => void = () => toast.show({ text: tPlaces('strength.location.saved'), tone: 'ok' }),
  ): Promise<string | null> => {
    const input = { locationId: place.id, baseRevision: place.revision, tags };
    const done = await sendOnce(accountId, 'setLocationEquipment', input, (o) => server.setLocationEquipment(input, o));
    if (!done.ok) return refusal(done.error);
    setProblem(null);
    setPlaces((all) => (Array.isArray(all) ? all.map((p) => (p.id === place.id ? done.value : p)) : all));
    saved();
    return null;
  };

  const restoreTag = async (placeId: string, tag: string, at: number) => {
    const all = latest.current;
    const place = Array.isArray(all) ? all.find((p) => p.id === placeId) : undefined;
    if (!place || place.equipmentTags.includes(tag)) return;
    const tags = [...place.equipmentTags];
    tags.splice(at, 0, tag);
    setProblem(await saveTags(place, tags));
  };

  const removeTag = async (place: StrengthLocation, tag: string, row: Element | null) => {
    if (busy) return;
    setBusy(true);
    watchRemoval(row, () => equipmentHeading.current);
    setProblem(
      await saveTags(
        place,
        place.equipmentTags.filter((other) => other !== tag),
        () =>
          toast.show({
            text: tPlaces('strength.location.tagRemoved', { tag }),
            tone: 'info',
            action: {
              label: t('action.undoDelete'),
              onPress: () => void restoreTag(place.id, tag, place.equipmentTags.indexOf(tag)),
            },
          }),
      ),
    );
    setBusy(false);
  };

  return (
    <section className="strength strength__places">
      <HeroImage art="locuri-de-antrenament" variant="banner" />
      <h1 tabIndex={-1} className="screen__title">
        {tPlaces('strength.location.title')}
      </h1>
      <p>{tPlaces('strength.location.intro')}</p>
      {places === 'loading' ? <LoadingState rows={2} /> : null}
      {places === 'failed' ? (
        <div>
          <p role="alert">{tPlaces('strength.location.loadFailed')}</p>
          <Button variant="secondary" onPress={() => void load()}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {Array.isArray(places) && places.length === 0 ? <EmptyState text={tPlaces('strength.location.empty')} /> : null}
      {Array.isArray(places) && places.length > 0 ? (
        <div className="card">
          <ul className="list">
            {places.map((place) => {
              const count = place.equipmentTags.length;
              const on = place.id === chosen?.id;
              return (
                <li key={place.id}>
                  <div className="row">
                    <button
                      type="button"
                      className="row__main"
                      aria-pressed={on}
                      onClick={() => choose(on ? null : place.id)}
                    >
                      <span className="row__text">
                        <span className="b13-places__name">
                          <span className="row__title">{place.name}</span>{' '}
                          {on ? <span className="badge">{tPlaces('strength.location.chosen')}</span> : null}
                        </span>{' '}
                        <span className="row__meta">
                          {pluralText(tPlaces('strength.location.tags', { n: String(count) }), count)}
                        </span>
                      </span>
                    </button>
                    <div className="row__trailing">
                      <button
                        type="button"
                        className="btn btn--text btn--icon"
                        aria-label={tPlaces('strength.location.renameNamed', { name: place.name })}
                        onClick={() => setRenaming(place)}
                      >
                        <Icon name="pencil" />
                      </button>
                      <button
                        type="button"
                        className="btn btn--danger btn--icon"
                        aria-label={tPlaces('strength.location.deleteNamed', { name: place.name })}
                        onClick={() => setRemoving(place)}
                      >
                        <Icon name="trash" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <Problem text={problem} />
      {Array.isArray(places) ? (
        <AddForm label={tPlaces('strength.location.name')} button={tPlaces('strength.location.add')} onSave={create} />
      ) : null}
      {chosen ? (
        <section className="strength__card" aria-labelledby="place-equipment">
          <h2 id="place-equipment" ref={equipmentHeading} tabIndex={-1}>
            {tPlaces('strength.location.equipment', { name: chosen.name })}
          </h2>
          {chosen.equipmentTags.length > 0 ? (
            <ul className="strength__tags">
              {chosen.equipmentTags.map((tag) => (
                <li key={tag} data-tag={tag}>
                  <button
                    type="button"
                    className="chip"
                    aria-label={tPlaces('strength.location.removeTag', { tag })}
                    aria-disabled={busy || undefined}
                    onClick={(event) => void removeTag(chosen, tag, event.currentTarget.closest('li'))}
                  >
                    {tag}
                    <Icon name="close" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>{tPlaces('strength.location.noTags')}</p>
          )}
          <p className="strength__cue">{tPlaces('strength.location.note')}</p>
          <AddForm
            key={chosen.id}
            bare
            label={tPlaces('strength.location.tag')}
            button={tPlaces('strength.location.addTag')}
            onSave={(tag) => saveTags(chosen, [...chosen.equipmentTags, tag])}
          />
        </section>
      ) : null}
      {renaming ? (
        <TextDialog
          title={tPlaces('strength.location.rename')}
          label={tPlaces('strength.location.name')}
          initial={renaming.name}
          onSave={(name) => rename(renaming, name)}
          onClose={() => setRenaming(null)}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={tPlaces('strength.location.delete')}
        body={removing ? tPlaces('strength.location.deleteConfirm', { name: removing.name }) : ''}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}
