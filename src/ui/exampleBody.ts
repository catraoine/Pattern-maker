import { createContext } from 'react';

/** True while the draft still uses the example body's numbers: the pages then say "Example body" where they would say
 *  "You", so the app never claims you measured when you didn't (Cat's pick, Dec 28: a shut
 *  door still opens on the example body, but it is called what it is). */
export const ExampleBody = createContext(false);

/** The column or line that names whose numbers these are. */
export const whoseNumbers = (example: boolean) => (example ? 'Example body' : 'You');
