import type { SavedPlan } from '../types';
import { trackEvent } from './analytics';
import { encodePlanInput, type PlanViewState } from './plan-url';
import { clearPlan, savePlan } from './storage';

export type PlanEditType = 'schedule' | 'unit' | 'inputs';

export function isTrueLabsPreview() {
  return (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    window.location.hash === '#preview-truelabs'
  );
}

// Update both language menus, including links opened in a new tab. Only carry
// recognized plan fields, never arbitrary query parameters from a shared URL.
export function syncPlanLinks(
  plan: SavedPlan,
  replaceUrl: boolean,
  view?: PlanViewState,
) {
  const search = '?' + encodePlanInput(plan.input, view);
  const { pathname, hash } = window.location;
  if (replaceUrl) {
    window.history.replaceState(null, '', pathname + search + hash);
  }
  document
    .querySelectorAll<HTMLAnchorElement>('a[data-lang-target]')
    .forEach((link) => {
      link.search = search;
      if (isTrueLabsPreview()) link.hash = hash;
    });
}

export function commitPlanEdit(
  plan: SavedPlan,
  view?: PlanViewState,
  editType?: PlanEditType,
) {
  const preview = isTrueLabsPreview();
  if (!preview) savePlan(plan);
  syncPlanLinks(plan, true, view);
  if (editType && !preview) {
    trackEvent('plan_edit', { editType });
  }
}

export function resetPlan(locale: string, confirmation: string) {
  if (!window.confirm(confirmation)) return;
  if (!isTrueLabsPreview()) clearPlan();
  window.location.replace('/' + locale + '/');
}
