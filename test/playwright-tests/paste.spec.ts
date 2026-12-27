import type { MathfieldElement } from '../../src/public/mathfield-element';

import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    pasteEventText?: string;
    lastInputValue?: string;
  }
}

// Not every browser can be granted the permission to read the system
// clipboard, and the clipboard is shared by every test running in parallel, so
// these tests replace what reading it returns.
async function openWithClipboardText(page: Page, text: string): Promise<void> {
  await page.goto('/dist/playwright-test-page/');
  test.skip(
    await page.evaluate(() => document.queryCommandSupported('paste')),
    'this browser pastes with `execCommand`, which needs the real clipboard'
  );
  await page.evaluate((text) => {
    navigator.clipboard.readText = async () => text;
  }, text);
}

const value = (page: Page) =>
  page.locator('#mf-1').evaluate((mf: MathfieldElement) => mf.value);

test('the Paste command sends a `paste` event and pastes the text', async ({
  page,
}) => {
  // A paste removes the `$$`; an insertion keeps them.
  await openWithClipboardText(page, '$$x+1$$');

  await page.locator('#mf-1').evaluate((mf: MathfieldElement) => {
    mf.addEventListener('paste', (ev: ClipboardEvent) => {
      window.pasteEventText = ev.clipboardData!.getData('text/plain');
    });
    mf.executeCommand('pasteFromClipboard');
  });

  await expect.poll(() => value(page)).toBe('x+1');
  expect(await page.evaluate(() => window.pasteEventText)).toBe('$$x+1$$');
});

test('cancelling the `paste` event stops the Paste command', async ({
  page,
}) => {
  await openWithClipboardText(page, 'x+1');

  await page.locator('#mf-1').evaluate((mf: MathfieldElement) => {
    mf.addEventListener('paste', (ev: ClipboardEvent) => {
      window.pasteEventText = ev.clipboardData!.getData('text/plain');
      ev.preventDefault();
    });
    mf.executeCommand('pasteFromClipboard');
  });

  await expect
    .poll(() => page.evaluate(() => window.pasteEventText))
    .toBe('x+1');
  expect(await value(page)).toBe('');
});

test('the Paste command pastes as text right after a switch to text mode', async ({
  page,
}) => {
  await openWithClipboardText(page, 'a b');

  await page.locator('#mf-1').evaluate((mf: MathfieldElement) => {
    mf.executeCommand(['switchMode', 'text']);
    mf.executeCommand('pasteFromClipboard');
  });

  await expect.poll(() => value(page)).toBe(String.raw`\text{a b}`);
});

// The parser throws on more than 200,000 characters.
const TOO_LONG = 'x'.repeat(200_001);

// Select everything in a field that holds `[1,2,3]`, and keep the value it has
// at each `input` event.
async function openWithSelection(page: Page): Promise<void> {
  await page.goto('/dist/playwright-test-page/');
  await page.locator('#mf-1').evaluate((mf: MathfieldElement) => {
    mf.value = '[1,2,3]';
    mf.addEventListener('input', () => {
      window.lastInputValue = mf.value;
    });
    mf.focus();
    mf.select();
  });
}

const pasteText = (page: Page, text: string) =>
  page.locator('#mf-1').evaluate((mf: MathfieldElement, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    mf.shadowRoot!.querySelector('[part=keyboard-sink]')!.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        cancelable: true,
        // Firefox ignores `clipboardData` and reads these two.
        data: text,
        dataType: 'text/plain',
      } as ClipboardEventInit)
    );
  }, text);

const undo = (page: Page) =>
  page
    .locator('#mf-1')
    .evaluate((mf: MathfieldElement) => mf.executeCommand('undo'));

const lastInputValue = (page: Page) =>
  page.evaluate(() => window.lastInputValue);

test('a paste that throws keeps the content, `input` events and undo', async ({
  page,
}) => {
  await openWithSelection(page);

  await pasteText(page, TOO_LONG);
  expect(await value(page)).toBe('[1,2,3]');

  await page.locator('#mf-1').press('4');
  await expect.poll(() => lastInputValue(page)).toBe('4');

  await undo(page);
  expect(await value(page)).toBe('[1,2,3]');
});

test('a click after a paste that throws puts the caret where it lands', async ({
  page,
}) => {
  await openWithSelection(page);
  const nextFrame = () =>
    page.evaluate(() => new Promise(requestAnimationFrame));

  // The right half of the `2`, whose offset is 4.
  await nextFrame();
  const [x, y] = await page
    .locator('#mf-1')
    .evaluate((mf: MathfieldElement) => {
      const { left, width, top, height } = mf.getElementInfo(4)!.bounds!;
      return [left + width * 0.75, top + height / 2];
    });

  await pasteText(page, TOO_LONG);
  await nextFrame();
  await page.mouse.click(x, y);
  expect(
    await page.locator('#mf-1').evaluate((mf: MathfieldElement) => mf.position)
  ).toBe(4);
});

test('an insertion that throws leaves `input` events working', async ({
  page,
}) => {
  await openWithSelection(page);

  const insertion = page
    .locator('#mf-1')
    .evaluate((mf: MathfieldElement, text) => mf.insert(text), TOO_LONG);
  await expect(insertion).rejects.toThrow('Maximum LaTeX input length');

  await page.locator('#mf-1').press('4');
  await expect.poll(() => lastInputValue(page)).toBe('4');
});
