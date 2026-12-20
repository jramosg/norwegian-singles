export function tabIndexForKey(key: string, index: number, count: number) {
  switch (key) {
    case 'ArrowRight':
      return (index + 1) % count;
    case 'ArrowLeft':
      return (index - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

export function tabProps(prefix: string, name: string, active: string) {
  return {
    id: `${prefix}-tab-${name}`,
    role: 'tab',
    'aria-selected': active === name,
    'aria-controls': `${prefix}-panel-${name}`,
    tabIndex: active === name ? 0 : -1,
  } as const;
}

export function panelProps(prefix: string, name: string, active: string) {
  return {
    id: `${prefix}-panel-${name}`,
    role: 'tabpanel',
    'aria-labelledby': `${prefix}-tab-${name}`,
    hidden: active !== name,
    tabIndex: 0,
  } as const;
}
