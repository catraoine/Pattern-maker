import { describe, expect, it } from 'vitest';
import { bestVoice, spoken } from './readAloud';

describe('read this step aloud', () => {
  it('says the step its own words, with marks in capitals read as words', () => {
    expect(spoken('down to the ZIP ENDS notch.')).toBe('down to the zip ends notch.');
    expect(spoken('chalk the BACK POCKET box  from the pattern.')).toBe('chalk the back pocket box from the pattern.');
    // Numbers, units and ordinary capitals are left for the voice.
    expect(spoken('The 60 cm invisible zip goes in.')).toBe('The 60 cm invisible zip goes in.');
    expect(spoken('Step 6. Put in the zip')).toBe('Step 6. Put in the zip');
  });

  it("picks the device's most natural English voice, then its default", () => {
    const v = (name: string, lang = 'en-US', def = false) => ({ name, lang, default: def });
    expect(bestVoice([v('Thomas', 'fr-FR'), v('Samantha', 'en-US', true), v('Serena (Premium)', 'en-GB')])?.name).toBe('Serena (Premium)');
    expect(bestVoice([v('Amélie', 'fr-CA', true), v('Daniel', 'en-GB'), v('Samantha', 'en-US', true)])?.name).toBe('Samantha');
    expect(bestVoice([v('Amélie', 'fr-CA', true)])).toBeUndefined();
    // An online voice sends the words away and is silent without signal, however natural it sounds.
    expect(bestVoice([{ ...v('Microsoft Aria Online (Natural)'), localService: false }, v('Microsoft Zira')])?.name).toBe('Microsoft Zira');
  });
});
