/** @jest-environment jsdom */
import type { TextFlowBinding, TextFlowEditor } from '@pdfme/common';
import {
  bindTextFlowEditor,
  readTextFlowText,
  readTextFlowSelection,
  setTextFlowSelection,
} from '../src/text/textFlowEditor.js';

// A confirmed composition is committed one task later; see textFlowEditor.ts.
const compositionSettled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('flowing Text native editor', () => {
  let element: HTMLDivElement;
  let editor: TextFlowEditor;
  let commitEdit: jest.Mock;
  let moveCaretVertically: jest.Mock;
  let undo: jest.Mock;
  let dispose: () => void;

  beforeEach(() => {
    element = document.createElement('div');
    element.contentEditable = 'true';
    element.tabIndex = 0;
    document.body.appendChild(element);
    element.focus();
    commitEdit = jest.fn();
    moveCaretVertically = jest.fn(() => true);
    undo = jest.fn();
    const binding: TextFlowBinding = {
      isLegacy: false,
      registerEditor: (registered) => {
        editor = registered;
        return () => undefined;
      },
      commitEdit,
      moveCaretVertically,
      undo,
    };
    dispose = bindTextFlowEditor(element, binding);
  });
  afterEach(() => {
    dispose();
    element.remove();
  });

  it('reads dictated newlines and browser block/filler markup without losing the last break', () => {
    element.innerHTML = 'A<div>B</div><div><br></div>';
    expect(readTextFlowText(element)).toBe('A\nB\n');
    element.textContent = 'A\n\nB\n';
    expect(readTextFlowText(element)).toBe('A\n\nB\n');
    element.innerHTML = 'A<div>B</div>C';
    expect(readTextFlowText(element)).toBe('A\nB\nC');
    element.innerHTML = 'A<div><br></div><div><br></div>';
    expect(readTextFlowText(element)).toBe('A\n\n');
    element.innerHTML = 'A<div><br></div>C';
    expect(readTextFlowText(element)).toBe('A\n\nC');
    element.innerHTML = 'A<span><br><br></span>B';
    expect(readTextFlowText(element)).toBe('A\n\nB');
  });

  it('counts a caret at a block-to-text boundary using its original sibling context', () => {
    element.innerHTML = 'A<div>B</div>C';
    window.getSelection()!.setBaseAndExtent(element, 2, element, 2);
    expect(readTextFlowSelection(element)).toEqual({ anchor: 4, focus: 4 });
    window.getSelection()!.setBaseAndExtent(element.childNodes[1], 1, element.childNodes[1], 1);
    expect(readTextFlowSelection(element)).toEqual({ anchor: 3, focus: 3 });
  });

  it('treats a delete-all BR filler as empty while preserving an actual saved newline text node', () => {
    element.innerHTML = '<br>';
    expect(readTextFlowText(element)).toBe('');
    const event = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      cancelable: true,
    });
    element.dispatchEvent(event);
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({ value: '', deleteBackwardAtStart: true }),
    );
    element.textContent = '\n';
    expect(readTextFlowText(element)).toBe('\n');
  });

  it('uses actual input text and not the Enter key to detect a dictated newline', () => {
    element.textContent = '音声\n';
    setTextFlowSelection(element, { anchor: 3, focus: 3 });
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({ value: '音声\n', preferNextRow: true }),
    );
  });

  it('recognizes Enter at the end of a row as a blank continuation', () => {
    element.innerHTML = 'だけです。<div><br></div>';
    const blank = element.lastChild!;
    window.getSelection()!.setBaseAndExtent(blank, 0, blank, 0);
    expect(readTextFlowText(element)).toBe('だけです。\n');
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertParagraph' }));
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        value: 'だけです。\n',
        selection: { anchor: 6, focus: 6 },
        preferNextRow: true,
      }),
    );
  });

  it('ignores the Safari trailing BR filler after Enter and inserts a blank row', () => {
    element.innerHTML = 'だけです。<br><br>';
    window.getSelection()!.setBaseAndExtent(element, 2, element, 2);
    expect(readTextFlowText(element)).toBe('だけです。\n');
    expect(readTextFlowSelection(element)).toEqual({ anchor: 6, focus: 6 });
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertLineBreak' }));
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        value: 'だけです。\n',
        selection: { anchor: 6, focus: 6 },
        preferNextRow: true,
      }),
    );

    element.innerHTML = 'だけです。<br><br><br>';
    window.getSelection()!.setBaseAndExtent(element, 3, element, 3);
    expect(readTextFlowText(element)).toBe('だけです。\n\n');
    expect(readTextFlowSelection(element)).toEqual({ anchor: 7, focus: 7 });

    element.innerHTML = '<br><br>';
    window.getSelection()!.setBaseAndExtent(element, 1, element, 1);
    expect(readTextFlowText(element)).toBe('\n');
    expect(readTextFlowSelection(element)).toEqual({ anchor: 1, focus: 1 });
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertLineBreak' }));
    expect(commitEdit).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: '\n', preferNextRow: true }),
    );
  });

  it('does not split or move focus during IME and commits once after final input', async () => {
    element.textContent = '前';
    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    element.dispatchEvent(new CompositionEvent('compositionstart'));
    element.textContent = '前変換';
    element.dispatchEvent(
      new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true }),
    );
    expect(commitEdit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(element);
    element.dispatchEvent(new CompositionEvent('compositionend'));
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    await compositionSettled();
    expect(commitEdit).toHaveBeenCalledTimes(1);
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({ value: '前変換', beforeSelection: { anchor: 1, focus: 1 } }),
    );
  });

  it('waits for the composition that the confirming key starts next, then commits the chain once', async () => {
    element.textContent = '前';
    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    element.dispatchEvent(new CompositionEvent('compositionstart'));
    element.textContent = '前変換';
    element.dispatchEvent(new CompositionEvent('compositionend'));
    // Typing during conversion confirms the text and starts the next composition
    // before any task can run. The row must stay untouched for that composition.
    await Promise.resolve();
    expect(commitEdit).not.toHaveBeenCalled();
    expect(editor.isComposing()).toBe(true);
    element.dispatchEvent(new CompositionEvent('compositionstart'));
    element.textContent = '前変換。';
    setTextFlowSelection(element, { anchor: 4, focus: 4 });
    element.dispatchEvent(
      new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true }),
    );
    await compositionSettled();
    expect(commitEdit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(element);
    element.dispatchEvent(new CompositionEvent('compositionend'));
    await compositionSettled();
    expect(commitEdit).toHaveBeenCalledTimes(1);
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({ value: '前変換。', beforeSelection: { anchor: 1, focus: 1 } }),
    );
    expect(editor.isComposing()).toBe(false);
  });

  it('commits a confirmed composition at once when the editor loses focus or another key follows', async () => {
    element.dispatchEvent(new CompositionEvent('compositionstart'));
    element.textContent = '変換';
    element.dispatchEvent(new CompositionEvent('compositionend'));
    element.dispatchEvent(new FocusEvent('blur'));
    expect(commitEdit).toHaveBeenCalledTimes(1);
    expect(commitEdit).toHaveBeenLastCalledWith(expect.objectContaining({ value: '変換' }));
    await compositionSettled();
    expect(commitEdit).toHaveBeenCalledTimes(1);

    element.dispatchEvent(new CompositionEvent('compositionstart'));
    element.textContent = '変換次';
    element.dispatchEvent(new CompositionEvent('compositionend'));
    // The key an IME is still handling may start another composition.
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Process', keyCode: 229 }));
    expect(commitEdit).toHaveBeenCalledTimes(1);
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(commitEdit).toHaveBeenCalledTimes(2);
    expect(commitEdit).toHaveBeenLastCalledWith(expect.objectContaining({ value: '変換次' }));
    await compositionSettled();
    expect(commitEdit).toHaveBeenCalledTimes(2);
  });

  it('preserves backwards selection while receiving a value update', () => {
    element.textContent = 'abcdef';
    setTextFlowSelection(element, { anchor: 5, focus: 2 });
    editor.setValue('abcdefgh');
    expect(readTextFlowSelection(element)).toEqual({ anchor: 5, focus: 2 });
    expect(document.activeElement).toBe(element);
  });

  it('defers failed-save rollback DOM changes until IME completes and cancels that draft', async () => {
    element.textContent = '操作前';
    element.dispatchEvent(new CompositionEvent('compositionstart'));
    element.textContent = '操作前変換中';
    editor.setValue('操作前', { anchor: 3, focus: 3 });
    expect(element.textContent).toBe('操作前変換中');
    element.dispatchEvent(new CompositionEvent('compositionend'));
    await compositionSettled();
    expect(element.textContent).toBe('操作前');
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it('replaces selected text with plain pasted multiline text without a continuation blank', () => {
    element.textContent = 'ABC';
    setTextFlowSelection(element, { anchor: 1, focus: 2 });
    const event = new Event('paste', { cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => 'X\r\nY\n' } });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        value: 'AX\nY\nC',
        inputType: 'insertFromPaste',
        preferNextRow: false,
      }),
    );
  });

  it('does not erase a selection when a pasted image has no plain text', () => {
    element.textContent = 'ABC';
    setTextFlowSelection(element, { anchor: 1, focus: 2 });
    const event = new Event('paste', { cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { types: ['image/png'], getData: () => '' },
    });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(element.textContent).toBe('ABC');
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it('retains the clicked caret for rollback when dictation provides input without beforeinput', () => {
    editor.setValue('ABC');
    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    element.dispatchEvent(new Event('pointerup'));
    element.textContent = 'AXBC';
    setTextFlowSelection(element, { anchor: 2, focus: 2 });
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({ beforeSelection: { anchor: 1, focus: 1 } }),
    );
  });

  it('routes undo as a whole flow operation and never fires on blur', () => {
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', metaKey: true, cancelable: true }),
    );
    expect(undo).toHaveBeenCalledTimes(1);
    element.blur();
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it('routes Backspace from a blank row even without a native input event', () => {
    const event = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      cancelable: true,
    });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        value: '',
        inputType: 'deleteContentBackward',
        deleteBackwardAtStart: true,
      }),
    );
  });

  it('leaves a blank editor in place for other delete input types', () => {
    const event = new InputEvent('beforeinput', {
      inputType: 'deleteContentForward',
      cancelable: true,
    });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it('sends Backspace at a nonempty row start to the flow instead of native input', () => {
    editor.setValue('だけです');
    setTextFlowSelection(element, { anchor: 0, focus: 0 });
    const event = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      cancelable: true,
    });
    element.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(element.textContent).toBe('だけです');
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        value: 'だけです',
        selection: { anchor: 0, focus: 0 },
        deleteBackwardAtStart: true,
      }),
    );

    commitEdit.mockClear();
    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    const middle = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      cancelable: true,
    });
    element.dispatchEvent(middle);
    expect(middle.defaultPrevented).toBe(false);
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it('handles row-start Backspace keydown without beforeinput and ignores a duplicate beforeinput', async () => {
    editor.setValue('だけです');
    window.getSelection()!.setBaseAndExtent(element.firstChild!, 0, element.firstChild!, 0);
    const keydown = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true });
    element.dispatchEvent(keydown);

    expect(keydown.defaultPrevented).toBe(true);
    expect(commitEdit).toHaveBeenCalledTimes(1);
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        value: 'だけです',
        selection: { anchor: 0, focus: 0 },
        inputType: 'deleteContentBackward',
        deleteBackwardAtStart: true,
      }),
    );

    const duplicate = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      cancelable: true,
    });
    element.dispatchEvent(duplicate);
    expect(duplicate.defaultPrevented).toBe(true);
    expect(commitEdit).toHaveBeenCalledTimes(1);

    await Promise.resolve();
    element.dispatchEvent(
      new InputEvent('beforeinput', { inputType: 'deleteContentBackward', cancelable: true }),
    );
    expect(commitEdit).toHaveBeenCalledTimes(2);
  });

  it('handles Backspace keydown from an empty row', () => {
    const keydown = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true });
    element.dispatchEvent(keydown);
    expect(keydown.defaultPrevented).toBe(true);
    expect(commitEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        value: '',
        deleteBackwardAtStart: true,
      }),
    );
  });

  it('keeps native Backspace for a mid-row caret, selected text, or active IME', () => {
    editor.setValue('だけです');
    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    const middle = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true });
    element.dispatchEvent(middle);
    expect(middle.defaultPrevented).toBe(false);

    setTextFlowSelection(element, { anchor: 0, focus: 1 });
    const selected = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true });
    element.dispatchEvent(selected);
    expect(selected.defaultPrevented).toBe(false);

    setTextFlowSelection(element, { anchor: 0, focus: 0 });
    element.dispatchEvent(new CompositionEvent('compositionstart'));
    const composing = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true });
    element.dispatchEvent(composing);
    expect(composing.defaultPrevented).toBe(false);
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it('moves a collapsed caret to the neighboring Text row with plain vertical arrows', () => {
    editor.setValue('甲乙丙');
    setTextFlowSelection(element, { anchor: 2, focus: 2 });

    for (const [key, direction] of [
      ['ArrowUp', 'up'],
      ['ArrowDown', 'down'],
    ] as const) {
      const event = new KeyboardEvent('keydown', { key, cancelable: true });
      element.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(moveCaretVertically).toHaveBeenLastCalledWith(direction, { anchor: 2, focus: 2 });
    }
    expect(moveCaretVertically).toHaveBeenCalledTimes(2);
    expect(commitEdit).not.toHaveBeenCalled();

    moveCaretVertically.mockReturnValueOnce(false);
    const edge = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    element.dispatchEvent(edge);
    expect(edge.defaultPrevented).toBe(false);
  });

  it('leaves modified arrows, selected text, and active composition to the native editor', () => {
    editor.setValue('甲乙丙');
    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    for (const modifier of [
      { shiftKey: true },
      { metaKey: true },
      { ctrlKey: true },
      { altKey: true },
    ]) {
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        cancelable: true,
        ...modifier,
      });
      element.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }

    setTextFlowSelection(element, { anchor: 0, focus: 2 });
    const selected = new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true });
    element.dispatchEvent(selected);
    expect(selected.defaultPrevented).toBe(false);

    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    element.dispatchEvent(new CompositionEvent('compositionstart'));
    const composing = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    element.dispatchEvent(composing);
    expect(composing.defaultPrevented).toBe(false);
    expect(moveCaretVertically).not.toHaveBeenCalled();
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it('keeps vertical movement inside a multiline legacy row until its first or last line', () => {
    editor.setValue('甲乙\n丙丁\n戊己', undefined, true);
    setTextFlowSelection(element, { anchor: 4, focus: 4 });
    for (const key of ['ArrowUp', 'ArrowDown']) {
      const event = new KeyboardEvent('keydown', { key, cancelable: true });
      element.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(moveCaretVertically).not.toHaveBeenCalled();

    setTextFlowSelection(element, { anchor: 1, focus: 1 });
    const above = new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true });
    element.dispatchEvent(above);
    expect(above.defaultPrevented).toBe(true);
    expect(moveCaretVertically).toHaveBeenLastCalledWith('up', { anchor: 1, focus: 1 });

    setTextFlowSelection(element, { anchor: 7, focus: 7 });
    const below = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    element.dispatchEvent(below);
    expect(below.defaultPrevented).toBe(true);
    expect(moveCaretVertically).toHaveBeenLastCalledWith('down', { anchor: 7, focus: 7 });
  });

  it('leaves CSS-wrapped lines to native arrows and moves only at the visible edge', () => {
    editor.setValue('abcdefgh');
    const originalRects = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
    Object.defineProperty(Range.prototype, 'getClientRects', {
      configurable: true,
      value: function (this: Range) {
        const top = this.startOffset < 4 ? 10 : 30;
        return [{ top, height: 12 }] as unknown as DOMRectList;
      },
    });
    try {
      const arrow = (offset: number, key: 'ArrowUp' | 'ArrowDown') => {
        setTextFlowSelection(element, { anchor: offset, focus: offset });
        const event = new KeyboardEvent('keydown', { key, cancelable: true });
        element.dispatchEvent(event);
        return event;
      };

      expect(arrow(2, 'ArrowDown').defaultPrevented).toBe(false);
      expect(arrow(6, 'ArrowUp').defaultPrevented).toBe(false);
      expect(moveCaretVertically).not.toHaveBeenCalled();

      expect(arrow(2, 'ArrowUp').defaultPrevented).toBe(true);
      expect(moveCaretVertically).toHaveBeenLastCalledWith('up', { anchor: 2, focus: 2 });
      expect(arrow(6, 'ArrowDown').defaultPrevented).toBe(true);
      expect(moveCaretVertically).toHaveBeenLastCalledWith('down', { anchor: 6, focus: 6 });
      expect(moveCaretVertically).toHaveBeenCalledTimes(2);
    } finally {
      if (originalRects) Object.defineProperty(Range.prototype, 'getClientRects', originalRects);
      else Reflect.deleteProperty(Range.prototype, 'getClientRects');
    }
  });
});
