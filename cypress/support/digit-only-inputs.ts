export interface DigitOnlyInputs {
  min: () => number;
  max: () => number;
  decimal: () => boolean;
  decimalSeparator: () => string;
  pattern: () => unknown;
}

type AngularDebugWindow = Window & {
  ng?: { getDirectives: (element: Element) => unknown[] };
};

const isDigitOnlyInputs = (candidate: unknown): candidate is DigitOnlyInputs =>
  typeof candidate === 'object' &&
  candidate !== null &&
  'min' in candidate &&
  typeof candidate.min === 'function' &&
  'max' in candidate &&
  typeof candidate.max === 'function' &&
  'decimal' in candidate &&
  typeof candidate.decimal === 'function' &&
  'decimalSeparator' in candidate &&
  typeof candidate.decimalSeparator === 'function' &&
  'pattern' in candidate &&
  typeof candidate.pattern === 'function';

export const getDigitOnlyInputs = (
  element: HTMLInputElement
): DigitOnlyInputs => {
  const debugWindow = element.ownerDocument
    .defaultView as AngularDebugWindow | null;
  const directive = debugWindow?.ng
    ?.getDirectives(element)
    .find(isDigitOnlyInputs);
  if (!directive) {
    throw new Error('DigitOnlyDirective was not found on the input');
  }
  return directive;
};
