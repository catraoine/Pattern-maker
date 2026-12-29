// The "What you'll need" list, sorted into what it is. The steps build one list in the order things are bought, which
// began with the length of cloth and ended with a tool: on Cut it that read as "Notions: 1.1 m of wool ... an invisible
// zip foot" (tools walk, Dec 29). The list itself stays one list, since the steps add to it and take from it by place.

type Needs = { cloth: string[]; notions: string[]; tools: string[] };

/** A length of cloth or lining to buy: "1.1 m of wool, 140 cm wide". Tape, elastic and binding are lengths with a
 *  width too ("1.2 m of 2 cm wide bias binding"), but narrow, and their width comes before their name. */
const CLOTH = /^[\d.]+ m of [^,]+, \d{2,3} cm wide\b/;
/** Something you use rather than sew in. */
const TOOL = /\bzip foot\b|\bloop turner\b/i;

export function needs(list: string[]): Needs {
  const cloth = list.filter((n) => CLOTH.test(n));
  const tools = list.filter((n) => !CLOTH.test(n) && TOOL.test(n));
  return { cloth, tools, notions: list.filter((n) => !cloth.includes(n) && !tools.includes(n)) };
}

/** A cutting note that a cutting step repeats word for word is left to that step, which Cut it shows under Cut and
 *  mark ("Cut: ..." is a sheer's own "How to cut the sheer"). Only cutting steps: "Before cutting" is said again by the
 *  first step, but Cut it doesn't show that one. */
export const saidInCutting = (line: string, steps: { title: string; text: string }[]) =>
  /^Cut: /.test(line) && steps.some((s) => /^(how to )?cut\b/i.test(s.title) && s.text.includes(line.slice(line.indexOf(': ') + 2)));
