/** A short mark of the step titles, so a changed list of steps keeps its own place in Sewing mode. */
export const stepsMark = (steps: { title: string }[]) => {
  let h = 0;
  for (const ch of steps.map((st) => st.title).join('|')) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `${steps.length}.${(h >>> 0).toString(36)}`;
};
