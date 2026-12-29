// The "What you'll need" list, sorted into what it is. The steps build one list in the order things are bought, which
// began with the length of cloth and ended with a tool: on Cut it that read as "Notions: 1.1 m of wool ... an invisible
// zip foot" (tools walk, Dec 29). The list itself stays one list, since the steps add to it and take from it by place.

type Needs = { cloth: string[]; notions: string[]; tools: string[] };

/** A length of cloth or lining to buy: "1.1 m of wool, 140 cm wide". Trims and tapes are lengths too, but have no width. */
const CLOTH = /^[\d.]+ m of .*\b\d+ cm wide\b/;
/** Something you use rather than sew in. */
const TOOL = /\bzip foot\b|\bloop turner\b/i;

export function needs(list: string[]): Needs {
  const cloth = list.filter((n) => CLOTH.test(n));
  const tools = list.filter((n) => !CLOTH.test(n) && TOOL.test(n));
  return { cloth, tools, notions: list.filter((n) => !cloth.includes(n) && !tools.includes(n)) };
}

/** A fabric note the steps repeat word for word is left to the steps ("Cut: ..." is a sheer's own cutting step). */
export const saidInSteps = (line: string, steps: { text: string }[]) => /^(Before cutting|Cut): /.test(line) && steps.some((s) => s.text.includes(line.slice(line.indexOf(': ') + 2)));
