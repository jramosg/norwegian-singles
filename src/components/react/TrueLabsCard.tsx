import { useEffect, useRef, useState } from 'react';
import {
  buildTrueLabsUrl,
  dismissTrueLabs,
  getTrueLabsLang,
  observeLinks,
  shouldShowTrueLabs,
} from '../../lib/truelabs';
import './TrueLabsCard.css';
import type { Locale } from '../../types';

type TrueLabsCopy = {
  title: string;
  hrv: string;
  recovery: string;
  easy: string;
  more: string;
  alpha: string;
  close: string;
  langNote?: string;
};

const copy: Record<Locale, TrueLabsCopy> = {
  en: {
    title:
      'Two free Garmin apps from TrueLabs, the developer of Norwegian Singles',
    hrv: 'Track your morning heart rate variability (HRV) against your usual range. Together with how you feel, the trend helps you judge how well you’re recovering between NSM sub-threshold sessions. Measure on your Garmin with a chest strap, phone-free. You can also import past readings.',
    recovery: 'Track recovery between sessions',
    easy: 'Keep easy runs easy',
    more: 'How they fit your NSM week',
    alpha:
      'Live DFA α1 helps estimate your first lactate threshold (LT1). Use it as a guide to stay below LT1 on easy runs between NSM sessions. Review FIT files online.',
    close: 'Dismiss TrueLabs recommendations',
  },
  es: {
    title:
      'Dos apps gratuitas para Garmin de TrueLabs, el creador de Norwegian Singles',
    hrv: 'Compara tu variabilidad de la frecuencia cardíaca (HRV) al despertar con tu rango habitual. La tendencia de varios días y tus sensaciones te ayudan a valorar cómo asimilas la carga y si te recuperas entre sesiones de subumbral del NSM. Mídela en tu Garmin con banda de pecho y sin móvil. También puedes importar tu historial.',
    recovery: 'Sigue tu recuperación entre sesiones',
    easy: 'Controla la intensidad de los rodajes suaves',
    more: 'Cómo usarlas en tu semana de NSM',
    alpha:
      'El DFA α1 en directo ayuda a estimar tu primer umbral de lactato (LT1). En los rodajes suaves del NSM, te orienta para mantenerte por debajo del LT1 y llegar con menos fatiga a la siguiente sesión. Analiza tus archivos FIT en la web.',
    close: 'Cerrar las recomendaciones de TrueLabs',
  },
  it: {
    title:
      'Due app gratuite per Garmin di TrueLabs, lo sviluppatore di Norwegian Singles',
    hrv: 'Confronta l’andamento dell’HRV al risveglio con i tuoi valori abituali e le tue sensazioni per valutare il recupero tra le sessioni NSM. Misurala sul Garmin con fascia toracica, senza telefono. Puoi anche importare lo storico.',
    recovery: 'Segui il recupero tra le sessioni',
    easy: 'Controlla l’intensità delle corse facili',
    more: 'Come usarle nella settimana NSM',
    alpha:
      'Il DFA α1 in tempo reale aiuta a stimare la prima soglia del lattato (LT1). Usala come riferimento per restare sotto soglia nelle corse facili del metodo NSM. Analizza i file FIT sul web.',
    close: 'Chiudi i suggerimenti di TrueLabs',
    langNote: 'In inglese',
  },
  'pt-BR': {
    title:
      'Dois apps gratuitos para Garmin da TrueLabs, criadora do Norwegian Singles',
    hrv: 'Compare a tendência da sua VFC ao acordar com seus valores habituais e com o que sente para avaliar a recuperação entre treinos do NSM. Meça no Garmin com cinta peitoral, sem celular. Você também pode importar seu histórico.',
    recovery: 'Acompanhe a recuperação entre treinos',
    easy: 'Controle o esforço nos treinos leves',
    more: 'Como usar os apps na semana de NSM',
    alpha:
      'O DFA α1 ao vivo ajuda a estimar o primeiro limiar de lactato (LT1). Use essa referência para correr abaixo dele nos dias leves do NSM. Analise arquivos FIT na web.',
    close: 'Fechar recomendações da TrueLabs',
    langNote: 'Em inglês',
  },
  fr: {
    title:
      'Deux applis Garmin gratuites de TrueLabs, créateur de Norwegian Singles',
    hrv: 'Comparez la tendance de votre VFC au réveil à vos valeurs habituelles et à vos sensations pour évaluer votre récupération entre les séances NSM. Mesurez-la sur votre Garmin avec une ceinture cardio, sans téléphone. Vous pouvez aussi importer votre historique.',
    recovery: 'Suivez votre récupération entre les séances',
    easy: 'Gérez l’effort en footing',
    more: 'Comment les utiliser dans votre semaine NSM',
    alpha:
      'Le DFA α1 en direct aide à estimer le premier seuil lactique (LT1). Ce repère vous aide à rester sous ce seuil lors des footings faciles du NSM. Analysez vos fichiers FIT en ligne.',
    close: 'Masquer les recommandations de TrueLabs',
    langNote: 'En anglais',
  },
  de: {
    title:
      'Zwei kostenlose Garmin-Apps von TrueLabs, dem Entwickler von Norwegian Singles',
    hrv: 'Vergleiche deinen morgendlichen HRV-Verlauf mit deinen üblichen Werten und deinem Körpergefühl. So kannst du die Erholung zwischen NSM-Einheiten einschätzen. Miss auf deiner Garmin mit Brustgurt, ohne Handy. Frühere Messwerte kannst du importieren.',
    recovery: 'Erholung zwischen Einheiten verfolgen',
    easy: 'Lockere Läufe locker halten',
    more: 'So nutzt du die Apps in deiner NSM-Woche',
    alpha:
      'Der Live-Wert von DFA α1 hilft dir, deine erste Laktatschwelle (LT1) abzuschätzen. Orientiere dich daran, um bei lockeren NSM-Läufen darunter zu bleiben. Analysiere FIT-Dateien online.',
    close: 'TrueLabs-Empfehlungen ausblenden',
    langNote: 'Auf Englisch',
  },
  ko: {
    title: 'Norwegian Singles를 만든 TrueLabs의 무료 Garmin 앱 두 가지',
    hrv: '기상 직후의 심박 변이도(HRV) 추세를 평소 수치와 비교하고 몸 상태도 함께 살펴보세요. NSM 훈련 사이에 얼마나 회복했는지 가늠할 수 있어요. 휴대폰 없이 Garmin 시계와 가슴 스트랩으로 측정하고 기존 기록도 가져올 수 있습니다.',
    recovery: '훈련 사이 회복 상태 확인',
    easy: '가벼운 달리기 강도 조절',
    more: 'NSM 훈련에 활용하는 방법',
    alpha:
      '실시간 DFA α1으로 첫 번째 젖산 역치(LT1)를 추정해 보세요. NSM의 가벼운 달리기 날에는 이 역치 아래로 강도를 유지하는 데 참고하세요. 웹에서 FIT 파일도 분석할 수 있습니다.',
    close: 'TrueLabs 추천 닫기',
    langNote: '영어',
  },
};

export default function TrueLabsCard({
  locale,
  placement,
  preview = false,
}: {
  locale: Locale;
  placement: 'home' | 'plan';
  preview?: boolean;
}) {
  const [visible, setVisible] = useState(true);
  const dismissedInMemoryRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      const show = !dismissedInMemoryRef.current && shouldShowTrueLabs();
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
    if (
      visible &&
      !preview &&
      card.current &&
      !dismissedInMemoryRef.current &&
      shouldShowTrueLabs()
    )
      return observeLinks(card.current, locale);
  }, [visible, preview, locale]);

  function onDismiss() {
    setVisible(false);
    if (!preview) {
      const persisted = dismissTrueLabs();
      if (!persisted) {
        dismissedInMemoryRef.current = true;
      }
      document.documentElement.dataset.truelabsDismissed = '1';
    }
  }

  const t = copy[locale];
  const lang = getTrueLabsLang(locale);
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
          href={buildTrueLabsUrl({ item: 'truehrv', locale, placement })}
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
          href={buildTrueLabsUrl({ item: 'truealpha1', locale, placement })}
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
