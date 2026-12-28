// One shared catalog exercise (C-ST-52; F-007): its facts, instructions and illustrations. Every illustration carries its
// credit, and an MIT one the licence text (docs/data-sources.md). Reached from the picker rows and the exercise history.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import {
  catalogCreditText,
  catalogFacts,
  catalogImageAlt,
  catalogSourceText,
  mitLicenceText,
  tExerciseCatalog,
} from '@reps/i18n/w2strength';
import { catalogImageUri, getCatalogExercise, type CatalogExerciseDetail } from '@reps/domain-strength';
import type { Uuid } from '@reps/shared/ids';
import { Button, Dialog, LoadingState, ReadError, useLoad } from '../../../ui-kit/index.ts';
import type { StrengthContext } from './shared.tsx';
import './strength.css';

function Detail({ exercise }: { exercise: CatalogExerciseDetail }): ReactElement {
  const { images, instructions, name } = exercise;
  return (
    <div className="strength">
      <dl>
        {catalogFacts(exercise).map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      {instructions.length > 0 ? (
        <section>
          <h3>{tExerciseCatalog('detail.instructions')}</h3>
          {exercise.instructionsReviewed ? null : <p>{tExerciseCatalog('detail.unreviewed')}</p>}
          <ol>
            {instructions.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>
      ) : null}
      {images.length > 0 ? (
        <section>
          <h3>{tExerciseCatalog('detail.illustrations')}</h3>
          <p>{tExerciseCatalog('detail.illustrationsUnreviewed')}</p>
          {images.map((image, index) => (
            <figure key={index} className="strength__illustration">
              <img src={catalogImageUri(image)} alt={catalogImageAlt(index + 1, images.length, name)} />
              <figcaption>
                {catalogCreditText(image.attribution, image.licence)}{' '}
                <a className="link" href={image.sourceUrl} target="_blank" rel="noreferrer">
                  {tExerciseCatalog('detail.imageSource')}
                </a>
                {image.licence === 'MIT' ? (
                  <details>
                    <summary>{tExerciseCatalog('detail.licenceText')}</summary>
                    <p className="strength__licence" lang="en">
                      {mitLicenceText(image.attribution)}
                    </p>
                  </details>
                ) : null}
              </figcaption>
            </figure>
          ))}
        </section>
      ) : null}
      <p>{catalogSourceText(exercise.source)}</p>
    </div>
  );
}

export function CatalogDetailDialog(props: { id: Uuid; name: string; onClose: () => void }): ReactElement {
  const { id, name, onClose } = props;
  const read = useCallback(() => getCatalogExercise(id), [id]);
  const [load, reload] = useLoad(read);
  return (
    <Dialog title={name} open onClose={onClose}>
      {load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {load.status === 'error' ? <ReadError text={t('error.generic')} onRetry={reload} /> : null}
      {load.status === 'ready' ? (
        load.value ? (
          <Detail exercise={load.value} />
        ) : (
          <p>{tExerciseCatalog('detail.notFound')}</p>
        )
      ) : null}
    </Dialog>
  );
}

/** The exercise history's way to the catalog detail: shown only for an exercise that has a catalog row. */
export function CatalogAbout({ ctx, exerciseId }: { ctx: StrengthContext; exerciseId: Uuid }): ReactElement | null {
  const { data } = ctx;
  const [found, setFound] = useState<{ id: Uuid; name: string } | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    // An optional link: a failed read offers none.
    void data.listExercises().then((r) => {
      if (!live || !r.ok) return;
      const exercise = r.value.find((e) => e.id === exerciseId);
      setFound(exercise?.catalogExerciseId ? { id: exercise.catalogExerciseId, name: exercise.name } : null);
    });
    return () => {
      live = false;
    };
  }, [data, exerciseId]);
  if (!found) return null;
  return (
    <>
      <Button variant="secondary" onPress={() => setOpen(true)}>
        {tExerciseCatalog('detail.about')}
      </Button>
      {open ? <CatalogDetailDialog id={found.id} name={found.name} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
