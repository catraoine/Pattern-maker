// Style remembers the question last open on a garment by the garment's name. Drawing a line can change that name (a
// shorter hem makes the "Knee A-line skirt" an "Above knee" one, and a changed look is "Your dress"), so Done on the
// drawing tool came back to the first question (pretend-tester walk of release EQ, Nov 29). The drawing tool hands the
// place back as it closes, and Style takes it whatever the name is now.
let back = false;
/** Called by the drawing tool as it closes, Done or back alike. */
export const handBackPlace = () => {
  back = true;
};
/** Whether Style is opening again after the drawing tool closed (the tool always closes back to Style). Read only:
 *  React may run Style's setup twice. */
export const placeHandedBack = () => back;
/** Clears the hand-back once Style has opened with it. */
export const placeTaken = () => {
  back = false;
};
