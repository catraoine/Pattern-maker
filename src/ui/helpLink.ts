// The way to Help & feedback from inside a window that sits over the app, such as a tool's info page (Cat, Dec 9: show
// Help & feedback with the tool clips). The app hands over how it opens the Help screen; the page asks for it here, so
// the info pages don't need it passed down through every window that has an i.
let opener: (() => void) | undefined;

export function setHelpOpener(open: (() => void) | undefined) {
  opener = open;
}

export function openHelp() {
  opener?.();
}
