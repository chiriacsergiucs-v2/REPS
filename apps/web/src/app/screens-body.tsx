// The body screens mounted by route id (Task 357). Loaded on demand as its own route chunk (App.tsx, G-092); the
// adapter is taken here, not through the services, so it stays out of the start chunk (D-481).
import type { ReactElement } from 'react';
import { parseUuid } from '@reps/shared/ids';
import { civilDateAt, deviceZone, type Instant } from '@reps/shared/time';
import {
  BodyCalculatorScreen,
  bodyData,
  MeasurementEntryScreen,
  MeasurementListScreen,
} from '../domains/body/index.ts';
import { WithBack } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { PATHS } from './routes.ts';
import { BODY_PATHS } from './routes-body.ts';
import { href, useRouter } from './router.tsx';
import { useServices } from './services.tsx';

function Screen({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement | null {
  const { account } = useServices();
  const { navigate } = useRouter();
  if (!account) return null;
  if (routeId === 'RT-111') {
    return (
      <WithBack parent={BODY_PATHS.measurements}>
        <BodyCalculatorScreen />
      </WithBack>
    );
  }
  if (routeId === 'RT-99') {
    return (
      <WithBack parent={PATHS.account}>
        <MeasurementListScreen
          data={bodyData}
          accountId={account.id}
          addHref={href(BODY_PATHS.add)}
          calculatorHref={href(BODY_PATHS.calculator)}
          editHref={(id) => href(BODY_PATHS.edit.replace(':masuratoareId', encodeURIComponent(id)))}
        />
      </WithBack>
    );
  }
  const id = routeId === 'RT-101' ? parseUuid(params.masuratoareId ?? '') : null;
  if (id && !id.ok) return <NotFound />;
  const zone = deviceZone();
  return (
    <WithBack parent={BODY_PATHS.measurements}>
      <MeasurementEntryScreen
        data={bodyData}
        accountId={account.id}
        entryId={id ? id.value : null}
        today={civilDateAt(new Date().toISOString() as Instant, zone)}
        zone={zone}
        onSaved={() => navigate(BODY_PATHS.measurements, { replace: true })}
      />
    </WithBack>
  );
}

export function BodyRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  if (!__FEATURE_F_141__) return <NotFound />;
  return (
    <RouteGuard auth="signedIn" features={['F-141']}>
      <Screen routeId={routeId} params={params} />
    </RouteGuard>
  );
}
