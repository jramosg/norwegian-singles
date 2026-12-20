import React from 'react';
import type { Locale } from '../../types';
import { isTrueLabsPreview } from '../../lib/plan-session';
import { clearPlan } from '../../lib/storage';

interface Props {
  locale: Locale;
  children?: React.ReactNode;
}

interface State {
  hasError: boolean;
}

const FALLBACK_COPY: Record<
  Locale,
  { title: string; body: string; action: string }
> = {
  en: {
    title: 'Your plan could not be displayed',
    body: 'Something went wrong while loading this training plan. Reset your saved plan and create a fresh one.',
    action: 'Create a new plan',
  },
  es: {
    title: 'No pudimos mostrar tu plan',
    body: 'Algo salió mal al cargar este plan de entrenamiento. Restablece tu plan guardado y crea uno nuevo.',
    action: 'Crear un nuevo plan',
  },
  ko: {
    title: '플랜을 표시할 수 없습니다',
    body: '훈련 플랜을 불러오는 중 문제가 발생했습니다. 저장된 플랜을 초기화하고 새 플랜을 만들어 주세요.',
    action: '새 플랜 만들기',
  },
  de: {
    title: 'Dein Plan konnte nicht angezeigt werden',
    body: 'Beim Laden dieses Trainingsplans ist ein Problem aufgetreten. Setze deinen gespeicherten Plan zurück und erstelle einen neuen.',
    action: 'Neuen Plan erstellen',
  },
  fr: {
    title: "Votre plan n'a pas pu s'afficher",
    body: 'Un problème est survenu lors du chargement de ce plan. Réinitialisez votre plan enregistré et créez-en un nouveau.',
    action: 'Créer un nouveau plan',
  },
  it: {
    title: 'Impossibile visualizzare il tuo piano',
    body: 'Si è verificato un problema durante il caricamento del piano. Ripristina il piano salvato e creane uno nuovo.',
    action: 'Crea un nuovo piano',
  },
  'pt-BR': {
    title: 'Não foi possível exibir seu plano',
    body: 'Algo deu errado ao carregar este plano de treino. Redefina seu plano salvo e crie um novo.',
    action: 'Criar um novo plano',
  },
};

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

    const { locale } = this.props;
    const copy = FALLBACK_COPY[locale] ?? FALLBACK_COPY.en;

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
