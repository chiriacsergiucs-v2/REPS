// A render fault shows k:error.generic with "Încearcă din nou" (ADR-033 point 8; native counterpart of the web's
// RouteErrorBoundary): `ErrorBoundary` is what a layout route exports for Expo Router, `WidgetBoundary` keeps a failing
// dashboard widget from taking the others down. Only a fixed source and code are logged (QG-05).
import { t } from '@reps/i18n';
import { logUnexpected } from '@reps/shared/logger';
import { Screen } from '@reps/ui-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { Component, useEffect, type ReactNode } from 'react';
import { RetryBlock } from './RetryBlock.tsx';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(() => logUnexpected({ source: 'route_boundary', code: 'render_fault' }), []);
  return (
    <Screen scroll>
      <RetryBlock text={t('error.generic')} onRetry={() => void retry()} />
    </Screen>
  );
}

export class WidgetBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(): void {
    logUnexpected({ source: 'widget_boundary', code: 'render_fault' });
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return <RetryBlock text={t('error.generic')} onRetry={() => this.setState({ failed: false })} />;
  }
}
