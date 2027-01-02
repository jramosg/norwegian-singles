import { useEffect, useRef, useState } from 'react';
import {
  dismissTrueLabs,
  observeLinks,
  shouldShowTrueLabs,
} from '../../lib/truelabs';
import './TrueLabsCard.css';
import type { Locale } from '../../types';
import type { TrueLabsCopy } from '../../i18n/island-copy-client';

export default function TrueLabsCard({
  locale,
  copy,
  placement,
  preview = false,
}: {
  locale: Locale;
  copy: TrueLabsCopy;
  placement: 'home' | 'plan';
  preview?: boolean;
}) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const sync = () => {
      const show = shouldShowTrueLabs();
      if (show) {
        delete document.documentElement.dataset.truelabsDismissed;
      } else {
        document.documentElement.dataset.truelabsDismissed = '1';
      }
      setVisible(preview || show);
    };
    sync();
    // Back navigation can restore the homepage from the browser cache.
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('storage', sync);
    };
  }, [preview]);

  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (visible && !preview && card.current && shouldShowTrueLabs())
      return observeLinks(card.current, locale);
  }, [visible, preview, locale]);

  function onDismiss() {
    setVisible(false);
    if (!preview) {
      dismissTrueLabs();
      document.documentElement.dataset.truelabsDismissed = '1';
    }
  }

  const t = copy;
  const lang = locale === 'es' ? 'es' : 'en';
  const outbound = {
    'data-monetization': 'truelabs',
    'data-placement': placement,
    target: '_blank',
    rel: 'noopener noreferrer',
    hrefLang: lang,
  };
  return (
    <aside
      ref={card}
      hidden={!visible}
      data-preview={preview ? '1' : undefined}
      className={`true-labs true-labs--${placement}`}
      aria-labelledby="true-labs-title"
    >
      <button type="button" onClick={onDismiss} aria-label={t.close}>
        ×
      </button>
      <h3 id="true-labs-title">{t.title}</h3>
      <div className="true-labs-links">
        <a
          {...outbound}
          data-item="truehrv"
          href={`https://truelabs.jonramos.dev/${lang}/#nsm=${placement}.truehrv.${locale}`}
        >
          <strong>TrueHRV ↗</strong> {t.recovery}
          {t.langNote && (
            <>
              {' '}
              <span className="true-labs-lang">{t.langNote}</span>
            </>
          )}
        </a>
        <a
          {...outbound}
          data-item="truealpha1"
          href={`https://truelabs.jonramos.dev/alpha1/${lang}/#nsm=${placement}.truealpha1.${locale}`}
        >
          <strong>TrueAlpha1 ↗</strong> {t.easy}
          {t.langNote && (
            <>
              {' '}
              <span className="true-labs-lang">{t.langNote}</span>
            </>
          )}
        </a>
      </div>
      <details>
        <summary>{t.more}</summary>
        <p>
          <strong>TrueHRV</strong> · {t.hrv}
        </p>
        <p>
          <strong>TrueAlpha1</strong> · {t.alpha}
        </p>
      </details>
    </aside>
  );
}
