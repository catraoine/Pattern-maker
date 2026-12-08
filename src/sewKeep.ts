import { stepLines } from './engine/stepLines';

/** A short mark of the step titles, so a changed list of steps keeps its own place in Sewing mode. */
export const stepsMark = (steps: { title: string; text: string }[]) => {
  let h = 0;
  // Each step's count of lines is in the mark too: ticks are kept by line number, so a step that gains or loses a
  // sentence under the same title must start unticked, not show its ticks one line off (fit week, Dec 8).
  for (const ch of steps.map((st) => `${st.title}:${stepLines(st.text).length}`).join('|')) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `${steps.length}.${(h >>> 0).toString(36)}`;
};
