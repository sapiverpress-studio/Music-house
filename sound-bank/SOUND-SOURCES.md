# Music House recorded sound upgrade — private staging
Preserve all existing five keyboard voices, with a new free-play-only unpitched sound group. Existing grand piano samples remain unchanged, credited to Alexander Holm, Salamander Grand Piano, CC BY 3.0. New assets are individual recorded note or instrument hit sound samples, not music recordings or melodies.

- Electric piano: Versilian Community Sample Library TX81Z FM Piano instruments, CC0-1.0. Captured electronic instrument tones. https://github.com/sgossner/VCSL (commit c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e).
- Organ: VCSL Pipe Organ, Quiet samples. The actual recordings were measured to be octave-up relative to filename in this stop; correct pitch is used in the mapping.
- Strings: Versilian Chamber Orchestra 2 Community Edition violin section, CC0, https://github.com/sgossner/VSCO-2-CE (commit 440300901dfe9275fd84e0b7763af1f8443ae62e).
- Music box: folkman, separate CC0 recorded single notes on Freesound. Exact individual source pages in bank.json. Music boxes have a high native note range; samples pitch-shifted to the keyboard range. No full tune is used.
- Hand drum, rhythm sticks (claves), shaker, triangle: individual percussion hits from VCSL, CC0.

Original sample audio has been trimmed, converted to compact mono MP3, balanced in level and mapped using actual measured root pitch. No purchased assets. Sustain loop ranges for organ/strings, natural one-shot percussion. Percussion options are available only in Free play, never in pitch games, and every key triggers the same unpitched sound. Existing Grand piano is unchanged. Existing synthesised pitched presets remain a clearly labelled fallback if a sample fetch fails; percussion will wait/retry rather than fake the sound.

Validation: 33 clips decoded via FFmpeg; 200 voice/note mappings (25 each for all eight new recorded/one-shot choices); pitch rates calculated from measured frequencies, one-shot rates all 1, sustain loop ranges present. keyboard.js passed Node syntax check. Browser test blocked: local Chromium installation missing and browser download returned 403. Separate actual mobile/desktop browser QA and physical listening required before claim of production readiness. No Netlify deployment. The patch targets exact current live deploy 6b2bb378433040a955909d1a and repo branch release/play-along-20261223; recheck snapshot before applying. Do not overwrite unrelated website files.

Audition MP3 plays one isolated C per pitched voice plus each unpitched hit, in order: Grand piano, Electric piano, Organ, Music box, Strings, Hand drum, Rhythm sticks (claves), Shaker, Triangle. Pauses between samples. It is an educational sound audition, no melody or music added.
