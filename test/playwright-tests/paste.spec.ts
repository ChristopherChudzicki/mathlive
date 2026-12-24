import type { MathfieldElement } from '../../src/public/mathfield-element';

import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    pasteEventText?: string;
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
