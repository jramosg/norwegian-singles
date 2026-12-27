import React from 'react';
import type { Locale } from '../../types';
import type { PlanErrorBoundaryCopy } from '../../i18n/island-copy-client';
import { isTrueLabsPreview } from '../../lib/plan-session';
import { clearPlan } from '../../lib/storage';

interface Props {
  locale: Locale;
  copy: PlanErrorBoundaryCopy;
  children?: React.ReactNode;
}

interface State {
  hasError: boolean;
}

export default class PlanErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Error is intentionally caught and handled via localized fallback UI.
  }

  handleReset = (): void => {
    if (!isTrueLabsPreview()) clearPlan();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { locale, copy } = this.props;

    return (
      <div className="pv-error-card" role="alert">
        <div className="pv-error-icon" aria-hidden="true">
          ⚠️
        </div>
        <h2 className="pv-error-title">{copy.title}</h2>
        <p className="pv-error-body">{copy.body}</p>
        <a
          href={`/${locale}`}
          className="btn btn-primary"
          onClick={this.handleReset}
        >
          {copy.action}
        </a>
        <style>{`
          .pv-error-card {
            max-width: 560px;
            margin: 0 auto;
            padding: var(--space-8) var(--space-6);
            text-align: center;
            background: var(--color-surface);
            border: 1px solid var(--color-border);
            border-radius: var(--radius-lg);
          }
          .pv-error-icon {
            font-size: 2.5rem;
            margin-bottom: var(--space-3);
          }
          .pv-error-title {
            font-size: var(--text-xl);
            margin-bottom: var(--space-3);
            color: var(--color-text-primary);
          }
          .pv-error-body {
            font-size: var(--text-sm);
            color: var(--color-text-secondary);
            margin: 0 auto var(--space-6);
            max-width: 44ch;
            line-height: 1.6;
          }
        `}</style>
      </div>
    );
  }
}
