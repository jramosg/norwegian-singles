import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { locales, t } from '../../../i18n/ui';
import { WatchSyncGearShelf } from '../CalendarExport';

describe('WatchSyncGearShelf', () => {
  it.each(locales)(
    'renders contextual watch and HR strap affiliate cards with disclosure for %s',
    (locale) => {
      const html = renderToStaticMarkup(
        createElement(WatchSyncGearShelf, { locale }),
      );

      expect(html).toContain(t(locale, 'export.gearTitle'));
      expect(html).toContain(t(locale, 'export.paidLinks'));
      expect(html).toContain(t(locale, 'export.gearWatchNote'));
      expect(html).toContain(t(locale, 'export.gearStrapNote'));

      expect(html).toContain('COROS PACE 4');
      expect(html).toContain('Polar H10');

      expect(html.match(/data-monetization="affiliate"/g)).toHaveLength(2);
      expect(html.match(/data-placement="export-watch-drawer"/g)).toHaveLength(
        2,
      );
      expect(html).toContain('data-item="coros-pace4"');
      expect(html).toContain('data-item="polar-h10"');
      expect(
        html.match(/rel="sponsored nofollow noopener noreferrer"/g),
      ).toHaveLength(2);
    },
  );
});
