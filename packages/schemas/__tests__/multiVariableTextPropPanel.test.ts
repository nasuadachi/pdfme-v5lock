/** @jest-environment jsdom */

import { TextDecoder, TextEncoder } from 'util';

Object.assign(globalThis, { TextDecoder, TextEncoder });

let propPanel: typeof import('../src/multiVariableText/propPanel.js').propPanel;

describe('multiVariableText property panel', () => {
  beforeAll(async () => {
    ({ propPanel } = await import('../src/multiVariableText/propPanel.js'));
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('ignores a Text schema when the old widget renders after a type change', async () => {
    const { propPanel: textPropPanel } = await import('../src/text/propPanel.js');
    const widget = propPanel.widgets?.mapDynamicVariables;
    const rootElement = document.createElement('div');
    const changeSchemas = jest.fn();

    expect(widget).toBeDefined();
    expect(() =>
      widget!({
        rootElement,
        activeSchema: { ...textPropPanel.defaultSchema, id: 'text-test' },
        changeSchemas,
        i18n: (key: string) => key,
        options: {},
      } as never),
    ).not.toThrow();

    expect(changeSchemas).not.toHaveBeenCalled();
    expect(rootElement.childElementCount).toBe(0);
  });

  it('recovers when the placeholder field is committed after its widget', async () => {
    const widget = propPanel.widgets?.mapDynamicVariables;
    const formElement = document.createElement('form');
    const parentElement = document.createElement('div');
    const rootElement = document.createElement('div');
    parentElement.appendChild(rootElement);
    formElement.appendChild(parentElement);
    document.body.appendChild(formElement);

    expect(widget).toBeDefined();
    expect(() =>
      widget!({
        rootElement,
        activeSchema: {
          ...propPanel.defaultSchema,
          id: 'multi-variable-text-test',
        },
        changeSchemas: () => undefined,
        i18n: (key: string) => key,
        options: {},
      } as never),
    ).not.toThrow();

    const placeholderRow = document.createElement('div');
    placeholderRow.className = 'ant-form-item';
    const placeholder = document.createElement('textarea');
    placeholder.id = 'placeholder-dynamic-var';
    placeholderRow.appendChild(placeholder);
    formElement.appendChild(placeholderRow);

    await Promise.resolve();

    expect(placeholderRow.style.display).toBe('none');
    expect(rootElement.querySelector('p')).not.toBeNull();
  });
});
