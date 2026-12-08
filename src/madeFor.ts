/** Who the printed pattern says it is made for: the person's name ("Me" prints as you), or on the example body the
 *  example body itself. Its PDFs said "MADE FOR ME" and "DRAFTED TO YOU" under an app warning that the example won't
 *  fit you (ER walk, Nov 29). */
export const madeForOf = (profile: string, example?: boolean): string => (example ? 'an example body' : profile);
