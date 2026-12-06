// Google refuses to sign anyone in from inside another app's built-in browser (its "disallowed_useragent" rule), so a
// sewist who taps our link in Instagram, Facebook, TikTok or similar and presses Continue with Google lands on a Google
// error page. Those apps name themselves in the browser's user agent; there, the app offers only the emailed code and
// says to open the page in Safari or Chrome for Google. Android's built-in browsers also mark themselves "; wv)" even when
// they don't name their app. A browser we don't recognise keeps the Google button as before.
const IN_APP = /\b(Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Line\/|musical_ly|BytedanceWebview|TikTok|Snapchat|Pinterest|LinkedInApp|Twitter|WhatsApp|MicroMessenger|KAKAOTALK)\b|; wv\)/i;

/** True inside another app's built-in browser, where Google sign-in is refused. */
export const inAppBrowser = (ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent) => IN_APP.test(ua);
