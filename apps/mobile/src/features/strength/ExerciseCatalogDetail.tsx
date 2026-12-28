// One shared catalog exercise on the phone (C-ST-52; web: catalog-detail.tsx): its facts, instructions and illustrations.
// Every illustration carries its credit, and an MIT one the licence text (docs/data-sources.md).
import {
  catalogImageUri,
  getCatalogExercise,
  strengthData,
  type CatalogExerciseDetail,
  type CatalogExerciseImage,
} from '@reps/domain-strength';
import { t } from '@reps/i18n';
import {
  catalogCreditText,
  catalogFacts,
  catalogImageAlt,
  catalogSourceText,
  mitLicenceText,
  tExerciseCatalog,
} from '@reps/i18n/w2strength';
import type { Uuid } from '@reps/shared/ids';
import { AppText, BottomSheet, Button, StatusBanner, TextButton, useTheme } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';

function Illustration({ image, alt }: { image: CatalogExerciseImage; alt: string }) {
  const [licence, setLicence] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <View>
      <Image
        accessible
        accessibilityLabel={alt}
        source={{ uri: catalogImageUri(image) }}
        resizeMode="contain"
        style={{ width: '100%', aspectRatio: 1 }}
      />
      <AppText variant="caption" color="muted">
        {catalogCreditText(image.attribution, image.licence)}
      </AppText>
      <TextButton
        label={tExerciseCatalog('detail.imageSource')}
        onPress={() => {
          setFailed(false);
          Linking.openURL(image.sourceUrl).catch(() => setFailed(true));
        }}
      />
      {failed ? <StatusBanner tone="error" message={tExerciseCatalog('detail.imageSourceFailed')} /> : null}
      {image.licence === 'MIT' ? (
        <>
          <TextButton
            label={tExerciseCatalog('detail.licenceText')}
            expanded={licence}
            onPress={() => setLicence((open) => !open)}
          />
          {licence ? <AppText variant="caption">{mitLicenceText(image.attribution)}</AppText> : null}
        </>
      ) : null}
    </View>
  );
}

// The attribution MoveKit asks for, in its own words: a licence notice is not translated (planning legal item 57).
const MOVEKIT_URL = 'https://movekit.com';
const CC_BY_URL = 'https://creativecommons.org/licenses/by/4.0/';

function MoveKitCredit() {
  const [failed, setFailed] = useState(false);
  const open = (url: string) => {
    setFailed(false);
    Linking.openURL(url).catch(() => setFailed(true));
  };
  return (
    <View>
      <TextButton
        label={[tExerciseCatalog('detail.movekitCredit'), ['(', MOVEKIT_URL, ')'].join('')].join(' ')}
        onPress={() => open(MOVEKIT_URL)}
      />
      <TextButton label={tExerciseCatalog('detail.movekitLicence')} onPress={() => open(CC_BY_URL)} />
      {failed ? <StatusBanner tone="error" message={tExerciseCatalog('detail.imageSourceFailed')} /> : null}
    </View>
  );
}

function Detail({ exercise }: { exercise: CatalogExerciseDetail }) {
  const theme = useTheme();
  const { images, instructions, name } = exercise;
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {catalogFacts(exercise).map((fact) => (
        <AppText key={fact.label}>{[fact.label, fact.value].join(': ')}</AppText>
      ))}
      {instructions.length > 0 ? (
        <>
          <AppText accessibilityRole="header">{tExerciseCatalog('detail.instructions')}</AppText>
          {exercise.instructionsReviewed ? null : (
            <AppText color="muted">{tExerciseCatalog('detail.unreviewed')}</AppText>
          )}
          {instructions.map((step, index) => (
            <AppText key={index}>{[index + 1, step].join('. ')}</AppText>
          ))}
        </>
      ) : null}
      {images.length > 0 ? (
        <>
          <AppText accessibilityRole="header">{tExerciseCatalog('detail.illustrations')}</AppText>
          <AppText color="muted">{tExerciseCatalog('detail.illustrationsUnreviewed')}</AppText>
          {images.map((image, index) => (
            <Illustration key={index} image={image} alt={catalogImageAlt(index + 1, images.length, name)} />
          ))}
        </>
      ) : null}
      <AppText color="muted">{catalogSourceText(exercise.source)}</AppText>
      {exercise.source === 'movekit' ? <MoveKitCredit /> : null}
    </View>
  );
}

type Read =
  | { status: 'loading' }
  | { status: 'error'; error: { readonly kind: string } }
  | { status: 'ready'; value: CatalogExerciseDetail | null };

function DetailBody({ id }: { id: Uuid }) {
  const [state, setState] = useState<Read>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void getCatalogExercise(id).then((r) => {
      if (live) setState(r.ok ? { status: 'ready', value: r.value } : { status: 'error', error: r.error });
    });
    return () => {
      live = false;
    };
  }, [id, attempt]);
  if (state.status === 'loading') return <LoadingLine />;
  if (state.status === 'error') {
    return (
      <RetryBlock
        error={state.error}
        onRetry={() => {
          setState({ status: 'loading' });
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  return state.value ? <Detail exercise={state.value} /> : <AppText>{tExerciseCatalog('detail.notFound')}</AppText>;
}

export function CatalogDetailSheet({ id, name, onClose }: { id: Uuid; name: string; onClose: () => void }) {
  return (
    <BottomSheet
      open
      title={name}
      onClose={onClose}
      footer={<Button variant="secondary" label={t('action.close')} onPress={onClose} />}
    >
      <DetailBody id={id} />
    </BottomSheet>
  );
}

/** The exercise history's way to the catalog detail: shown only for an exercise that has a catalog row. */
export function CatalogAbout({ exerciseId }: { exerciseId: Uuid }) {
  const [found, setFound] = useState<{ id: Uuid; name: string } | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    // An optional link: a failed read offers none.
    const read = async () => {
      const r = await strengthData.listExercises();
      if (!live || !r.ok) return;
      const exercise = r.value.find((e) => e.id === exerciseId);
      setFound(exercise?.catalogExerciseId ? { id: exercise.catalogExerciseId, name: exercise.name } : null);
    };
    read().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [exerciseId]);
  if (!found) return null;
  return (
    <>
      <Button variant="secondary" label={tExerciseCatalog('detail.about')} onPress={() => setOpen(true)} />
      {open ? <CatalogDetailSheet id={found.id} name={found.name} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
