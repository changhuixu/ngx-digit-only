import { computed, Directive, ElementRef, inject, input } from '@angular/core';
import {
  isNavigationOrShortcutKey,
  matchesFullPattern,
} from './input-validation';

@Directive({
  selector: '[mask]',
  host: {
    '(beforeinput)': 'onBeforeInput($event)',
    '(keydown)': 'onKeyDown($event)',
    '(paste)': 'onPaste($event)',
    '(drop)': 'onDrop($event)',
  },
})
export class MaskDirective {
  readonly pattern = input('');

  private readonly regex = computed(() => {
    const pattern = this.pattern();
    return pattern ? new RegExp(pattern) : null;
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
    const regex = this.regex();

    for (const character of text) {
      const nextValue =
        candidate.slice(0, cursor) + character + candidate.slice(cursor);
      if (!matchesFullPattern(regex, nextValue)) {
        return false;
      }

      candidate = nextValue;
      cursor += character.length;
    }

    return true;
  }

  private insertFilteredText(text: string): void {
    const inputElement = this.inputElement;
    const [start, end] = this.getSelectionRange();
    const maxLength = inputElement.maxLength;
    let candidate =
      inputElement.value.slice(0, start) + inputElement.value.slice(end);
    let cursor = start;
    let insertedText = '';
    const regex = this.regex();

    for (const character of text) {
      const nextValue =
        candidate.slice(0, cursor) + character + candidate.slice(cursor);
      if (
        (maxLength > 0 && nextValue.length > maxLength) ||
        !matchesFullPattern(regex, nextValue)
      ) {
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
