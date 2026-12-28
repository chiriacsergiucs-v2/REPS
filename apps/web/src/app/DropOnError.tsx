// A boundary for an app-open sheet or dialog loaded on demand: when its chunk fails to load (or it fails to render) it
// draws nothing and tells the caller; without it the failure would blank the app.
import { Component, type ReactNode } from 'react';

export class DropOnError extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(): void {
    this.props.onError();
  }
  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
