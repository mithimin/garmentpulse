// apps/web/components/copyText.test.ts
//
// Checks that copying still works when the browser refuses the newer way. The
// browser is pretended: there is no real clipboard in a test.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from './copyText';

function pretendBrowser(newWayWorks: boolean, oldWayWorks: boolean) {
  const writeText = vi.fn(() =>
    newWayWorks ? Promise.resolve() : Promise.reject(new Error('NotAllowedError')),
  );
  const box = { value: '', style: {}, setAttribute: vi.fn(), select: vi.fn(), remove: vi.fn() };
  const execCommand = vi.fn(() => oldWayWorks);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  vi.stubGlobal('document', {
    activeElement: null,
    createElement: () => box,
    body: { appendChild: vi.fn() },
    execCommand,
  });
  return { writeText, box, execCommand };
}

afterEach(() => vi.unstubAllGlobals());

describe('copyText', () => {
  it('uses the newer way when the browser allows it', async () => {
    const browser = pretendBrowser(true, false);
    expect(await copyText('L3UGW8VS9C')).toBe(true);
    expect(browser.writeText).toHaveBeenCalledWith('L3UGW8VS9C');
    expect(browser.execCommand).not.toHaveBeenCalled();
  });

  it('uses the older way when the newer one is refused', async () => {
    const browser = pretendBrowser(false, true);
    expect(await copyText('L3UGW8VS9C')).toBe(true);
    expect(browser.box.value).toBe('L3UGW8VS9C');
    expect(browser.execCommand).toHaveBeenCalledWith('copy');
    expect(browser.box.remove).toHaveBeenCalled();
  });

  it('says it did not work when both are refused', async () => {
    pretendBrowser(false, false);
    expect(await copyText('L3UGW8VS9C')).toBe(false);
  });
});
