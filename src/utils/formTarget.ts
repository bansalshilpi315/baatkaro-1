/**
 * Pure helper to detect whether an event target (or active element) is inside
 * an interactive text/form control so global touch/pointer/keyboard handlers
 * never call `preventDefault()` or hijack focus away from mobile keyboards.
 */
export function isFormFieldTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;

  const el = target as {
    tagName?: unknown;
    isContentEditable?: unknown;
    closest?: (selector: string) => unknown;
  };

  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    tag === 'LABEL' ||
    tag === 'FORM' ||
    el.isContentEditable === true
  ) {
    return true;
  }

  if (typeof el.closest === 'function') {
    try {
      return Boolean(
        el.closest('input, textarea, select, label, form, [contenteditable="true"]'),
      );
    } catch {
      return false;
    }
  }

  return false;
}
