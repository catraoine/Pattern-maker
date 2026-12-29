import { describe, expect, it } from 'vitest';
import { saveMayFail } from './download';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPHONE_INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.0';
const ANDROID_WEBVIEW = 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36';
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

describe('where a phone may not save a file (the share sheet takes it there)', () => {
  it('a phone opened from its home screen', () => expect(saveMayFail(IPHONE_SAFARI, true)).toBe(true));
  it("a phone inside another app's browser", () => {
    expect(saveMayFail(IPHONE_INSTAGRAM, false)).toBe(true);
    expect(saveMayFail(ANDROID_WEBVIEW, false)).toBe(true);
  });
  it('not a phone in its own browser, nor a computer', () => {
    expect(saveMayFail(IPHONE_SAFARI, false)).toBe(false);
    expect(saveMayFail(MAC_CHROME, false)).toBe(false);
    expect(saveMayFail(MAC_CHROME, true)).toBe(false);
  });
});
