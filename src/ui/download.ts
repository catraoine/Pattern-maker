// Handing a file to the person: the share sheet on phones, a download everywhere else.
import { inAppBrowser } from '../cloud/inAppBrowser';

// Phones can hand a file to the share sheet (email, Files, AirDrop, a printer app); most desktops can't.
export const canShareFiles = (() => {
  try {
    return (
      typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'x.pdf', { type: 'application/pdf' })] })
    );
  } catch {
    return false;
  }
})();

/** Opened from the home screen, or inside another app's built-in browser (a link tapped in an email or social app), a
 *  phone can do nothing at all when a page saves a file: a round 1 tester's sewing steps "wouldn't download" (Dec 22),
 *  and round 2 asks testers to put the app on their home screen. There the file goes to the share sheet instead, which
 *  saves it to Files, prints it or mails it. */
export function saveMayFail(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, standalone = homeScreen()): boolean {
  return /iPhone|iPad|iPod|Android/i.test(ua) && (standalone || inAppBrowser(ua));
}

function homeScreen(): boolean {
  if (typeof window === 'undefined') return false;
  return !!window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** A download straight from the person's tap on a ready file (Print's Download buttons). Only from the tap itself, with
 *  nothing awaited first: a phone opens the share sheet only then, and only one at a time. */
export function downloadFromTap(data: BlobPart, type: string, name: string) {
  if (canShareFiles && saveMayFail()) {
    // (Closed by the person, nothing more happens; refused by the phone, the ordinary download is tried after all.)
    navigator.share({ files: [new File([data], name, { type })], title: name }).catch((e: Error) => {
      if (e.name !== 'AbortError') download(data, type, name);
    });
    return;
  }
  download(data, type, name);
}

export function download(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
