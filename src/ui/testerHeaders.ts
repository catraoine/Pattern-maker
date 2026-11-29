/** The header that tells the photo, idea and toile readers this is a fit tester, when a code is kept. In a module of its
 *  own so the readers' boxes and Your account's Tester section can both use it without importing each other. */
export const testerHeaders = (code: string | undefined): Record<string, string> => (code ? { 'x-tester-code': code } : {});
