const dismissed = 'nsm-truelabs-dismissed';

export function shouldShowTrueLabs() {
  try {
    return localStorage.getItem(dismissed) !== '1';
  } catch {
    // Don't repeatedly promote the apps if a dismissal can't be remembered.
    return false;
  }
}

export function dismissTrueLabs() {
  try {
    localStorage.setItem(dismissed, '1');
  } catch {
    // The card is still dismissed for the current page.
  }
}
