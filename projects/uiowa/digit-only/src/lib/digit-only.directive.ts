import {
  computed,
  Directive,
  ElementRef,
  inject,
  input,
  numberAttribute,
} from '@angular/core';
import {
  isNavigationOrShortcutKey,
  matchesFullPattern,
} from './input-validation';

const countOccurrences = (value: string, search: string): number =>
  search ? value.split(search).length - 1 : 0;

const toMin = (value: unknown): number => numberAttribute(value, -Infinity);
const toMax = (value: unknown): number => numberAttribute(value, Infinity);

@Directive({
  selector: '[digitOnly]',
  host: {
    '(beforeinput)': 'onBeforeInput($event)',
    '(keydown)': 'onKeyDown($event)',
    '(paste)': 'onPaste($event)',
    '(drop)': 'onDrop($event)',
  },
})
export class DigitOnlyDirective {
  readonly decimal = input(false);
  readonly decimalSeparator = input('.');
  readonly allowNegatives = input(false);
  readonly allowPaste = input(true);
  readonly negativeSign = input('-');
  readonly min = input(-Infinity, { transform: toMin });
  readonly max = input(Infinity, { transform: toMax });
  readonly pattern = input<string | RegExp>();

  private readonly regex = computed(() => {
    const pattern = this.pattern();
    if (!pattern) {
      return null;
    }

    return pattern instanceof RegExp
      ? new RegExp(pattern.source, pattern.flags)
      : new RegExp(pattern);
  });

  private readonly el = inject(ElementRef<HTMLInputElement>);
  inputElement = this.el.nativeElement;

  onBeforeInput(event: InputEvent): void {
    if (!event.inputType.startsWith('insert')) {
      return;
    }

    const text = event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
    if (!text) {
      return;
    }

    const [start, end] = this.getSelectionRange();
    if (!this.canInsertText(text, start, end)) {
      event.preventDefault();
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (isNavigationOrShortcutKey(event)) {
      return;
    }

    const [start, end] = this.getSelectionRange();
    if (!this.canInsertText(event.key, start, end)) {
      event.preventDefault();
    }
  }

  onPaste(event: ClipboardEvent): void {
    if (!this.allowPaste()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const pastedText =
      event.clipboardData?.getData('text/plain') ??
      event.clipboardData?.getData('text') ??
      '';
    this.insertFilteredText(pastedText);
    event.preventDefault();
  }

  onDrop(event: DragEvent): void {
    const droppedText =
      event.dataTransfer?.getData('text/plain') ??
      event.dataTransfer?.getData('text') ??
      '';
    this.inputElement.focus();
    this.insertFilteredText(droppedText);
    event.preventDefault();
  }

  private canInsertText(text: string, start: number, end: number): boolean {
    const value = this.inputElement.value;
    let candidate = value.slice(0, start) + value.slice(end);
    let cursor = start;

    for (const character of text) {
      const nextValue =
        candidate.slice(0, cursor) + character + candidate.slice(cursor);
      if (!this.isAllowedCharacter(character, nextValue)) {
        return false;
      }

      candidate = nextValue;
      cursor += character.length;
    }

    return true;
  }

  private isAllowedCharacter(character: string, candidate: string): boolean {
    const separator = this.decimalSeparator();
    if (this.decimal() && character === separator) {
      return countOccurrences(candidate, separator) === 1;
    }

    const sign = this.negativeSign();
    if (this.allowNegatives() && character === sign) {
      return (
        candidate.startsWith(sign) && countOccurrences(candidate, sign) === 1
      );
    }

    if (!/^[0-9]$/.test(character)) {
      return false;
    }

    if (!this.matchesPattern(candidate)) {
      return false;
    }

    // Normalize the configured leading negative sign for numeric checks only.
    const hasNegativeSign =
      this.allowNegatives() && !!sign && candidate.startsWith(sign);
    const unsignedValue = hasNegativeSign
      ? candidate.slice(sign.length)
      : candidate;
    const decimalSeparator = this.decimalSeparator();
    const normalizedValue =
      this.decimal() && decimalSeparator
        ? unsignedValue.replace(decimalSeparator, '.')
        : unsignedValue;
    const numericValue = Number(
      hasNegativeSign ? '-' + normalizedValue : normalizedValue
    );
    return (
      Number.isNaN(numericValue) ||
      this.isInRangeOrCanBeExtended(candidate, numericValue)
    );
  }

  private isInRangeOrCanBeExtended(
    value: string,
    numericValue: number
  ): boolean {
    const min = this.min();
    const max = this.max();
    if (min > max) {
      return false;
    }

    if (numericValue >= min && numericValue <= max) {
      return true;
    }

    const sign = this.negativeSign();
    const isNegative = this.allowNegatives() && value.startsWith(sign);
    if (
      (!isNegative && numericValue > max) ||
      (isNegative && numericValue < min)
    ) {
      return false;
    }

    const separator = this.decimalSeparator();
    const separatorIndex =
      this.decimal() && separator ? value.indexOf(separator) : -1;
    if (separatorIndex !== -1) {
      const fractionalDigits =
        value.length - separatorIndex - separator.length;
      const step = 10 ** -fractionalDigits;
      const lower = isNegative ? numericValue - step : numericValue;
      const upper = isNegative ? numericValue : numericValue + step;
      return isNegative
        ? min <= upper && max > lower
        : min < upper && max >= lower;
    }

    if (this.decimal() && separator) {
      const lower = isNegative ? numericValue - 1 : numericValue;
      const upper = isNegative ? numericValue : numericValue + 1;
      const canAddDecimal = isNegative
        ? min <= upper && max > lower
        : min < upper && max >= lower;
      if (canAddDecimal) {
        return true;
      }
    }

    if (!isNegative && numericValue === 0) {
      return false;
    }

    let scale = 10;
    for (let digits = 0; digits < 309; digits++) {
      const scaledValue = numericValue * scale;
      const lower = isNegative ? scaledValue - (scale - 1) : scaledValue;
      const upper = isNegative ? scaledValue : lower + scale - 1;
      if (lower <= max && upper >= min) {
        return true;
      }

      if ((!isNegative && lower > max) || (isNegative && upper < min)) {
        return false;
      }
      scale *= 10;
    }

    return false;
  }

  private matchesPattern(value: string): boolean {
    const pattern = this.regex();
    if (matchesFullPattern(pattern, value)) {
      return true;
    }

    let numericPart = value;
    const sign = this.negativeSign();
    if (this.allowNegatives() && numericPart.startsWith(sign)) {
      numericPart = numericPart.slice(sign.length);
    }

    const separator = this.decimalSeparator();
    if (this.decimal() && separator && numericPart.startsWith(separator)) {
      numericPart = numericPart.slice(separator.length);
    }

    return numericPart !== value && matchesFullPattern(pattern, numericPart);
  }

  private insertFilteredText(text: string): void {
    const inputElement = this.inputElement;
    const [start, end] = this.getSelectionRange();
    const maxLength = inputElement.maxLength;
    let candidate =
      inputElement.value.slice(0, start) + inputElement.value.slice(end);
    let cursor = start;
    let insertedText = '';
    const decimalSeparator = this.decimalSeparator();
    const textToInsert =
      this.decimal() &&
      decimalSeparator &&
      countOccurrences(text, decimalSeparator) > 1
        ? text.split(decimalSeparator).join('')
        : text;

    for (const character of textToInsert) {
      const nextValue =
        candidate.slice(0, cursor) + character + candidate.slice(cursor);
      const allowed = this.isAllowedCharacter(character, nextValue);
      if ((maxLength > 0 && nextValue.length > maxLength) || !allowed) {
        continue;
      }

      candidate = nextValue;
      cursor += character.length;
      insertedText += character;
    }

    if (!insertedText) {
      return;
    }

    inputElement.setRangeText(insertedText, start, end, 'end');
    inputElement.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private getSelectionRange(): [number, number] {
    const start =
      this.inputElement.selectionStart ?? this.inputElement.value.length;
    const end = this.inputElement.selectionEnd ?? start;
    return [start, end];
  }
}
