const navigationKeys = new Set([
  'Backspace',
  'Delete',
  'Tab',
  'Escape',
  'Enter',
  'Home',
  'End',
  'ArrowLeft',
  'ArrowRight',
  'Clear',
  'Copy',
  'Paste',
]);

export function isNavigationOrShortcutKey(event: KeyboardEvent): boolean {
  return (
    navigationKeys.has(event.key) ||
    ((event.ctrlKey || event.metaKey) &&
      ['a', 'c', 'v', 'x'].includes(event.key.toLowerCase()))
  );
}

export function matchesFullPattern(
  pattern: RegExp | null,
  value: string
): boolean {
  if (!pattern || pattern.source === '(?:)') {
    return true;
  }

  const flags = pattern.flags.replace(/[gym]/g, '');
  return new RegExp(`^(?:${pattern.source})$`, flags).test(value);
}
