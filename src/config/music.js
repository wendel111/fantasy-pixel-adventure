// Trilhas chiptune originais. Cada token é um passo (colcheia por padrão):
//   'D5' = nota, '-' = sustenta a nota anterior, '.' = pausa, '|' = barra (ignorada).
// Bateria: k = bumbo, s = caixa, h = chimbal.

export const TRACKS = {
  menu: {
    bpm: 100,
    channels: [
      { wave: 'triangle', vol: 0.22, notes: `
        D5 - - - A4 - - - | C5 - D5 - E5 - - - | F5 - E5 - D5 - C5 - | A4 - - - - - - - |
        D5 - - - A4 - - - | C5 - D5 - E5 - G5 - | F5 - E5 - C5 - E5 - | D5 - - - - - - - |` },
      { wave: 'square', vol: 0.05, notes: `
        D4 A4 F4 A4 D4 A4 F4 A4 | C4 G4 E4 G4 C4 G4 E4 G4 | F4 C5 A4 C5 F4 C5 A4 C5 | A3 E4 C4 E4 A3 E4 C#4 E4 |` },
      { wave: 'triangle', vol: 0.2, notes: `
        D3 - - - - - - - | C3 - - - - - - - | F2 - - - - - - - | A2 - - - - - - - |` },
    ],
  },

  forest: {
    bpm: 132,
    channels: [
      { wave: 'square', vol: 0.09, sustain: 0.6, notes: `
        D5 - F5 - A5 - G5 F5 | E5 - C5 - D5 - - - | A4 - C5 - D5 - E5 F5 | G5 - F5 - E5 - - - |
        D5 - F5 - A5 - C6 - | B5 - A5 - G5 - F5 - | E5 F5 G5 - F5 E5 D5 - | C5 - E5 - D5 - - - |` },
      { wave: 'triangle', vol: 0.24, notes: `
        D3 . D3 . A2 . D3 . | C3 . C3 . G2 . C3 . | F2 . F2 . C3 . F2 . | G2 . G2 . A2 . A2 . |` },
      { wave: 'drums', vol: 0.18, notes: `k . h . s . h . | k k h . s . h h |` },
    ],
  },

  cave: {
    bpm: 92,
    channels: [
      { wave: 'triangle', vol: 0.2, notes: `
        A4 - - - C5 - E5 - | D5 - - - C5 - B4 - | A4 - - - E4 - - - | G4 - A4 - B4 - - - |
        C5 - - - B4 - A4 - | G4 - - - E4 - G4 - | A4 - - - - - - - | . . . . E5 - D5 - |` },
      { wave: 'square', vol: 0.035, detune: 8, notes: `
        . . A5 . . . E5 . | . . F5 . . . D5 . | . . E5 . . . C5 . | . . B4 . . . G#4 . |` },
      { wave: 'triangle', vol: 0.22, notes: `
        A2 - - - - - - - | F2 - - - - - - - | C3 - - - - - - - | E2 - - - - - - - |` },
      { wave: 'drums', vol: 0.1, notes: `k . . . . . h . | k . . . s . . . |` },
    ],
  },

  castle: {
    bpm: 140,
    channels: [
      { wave: 'square', vol: 0.085, sustain: 0.6, notes: `
        E5 - B4 - E5 F#5 G5 - | F#5 - E5 - D#5 - B4 - | E5 - G5 - B5 - A5 G5 | F#5 - - - B4 - - - |
        C6 - B5 - A5 - G5 - | F#5 - G5 - A5 - B5 - | G5 F#5 E5 - D#5 - E5 - | E5 - - - . . . . |` },
      { wave: 'triangle', vol: 0.24, notes: `
        E2 E3 E2 E3 E2 E3 E2 E3 | C2 C3 C2 C3 C2 C3 C2 C3 | A2 A3 A2 A3 A2 A3 A2 A3 | B2 B3 B2 B3 B2 B3 B2 B3 |` },
      { wave: 'drums', vol: 0.17, notes: `k . h k s . h . | k . h k s . h h |` },
    ],
  },

  boss: {
    bpm: 162,
    channels: [
      { wave: 'sawtooth', vol: 0.06, notes: `
        E5 E5 G5 E5 A5 E5 G5 E5 | F5 F5 A5 F5 B5 A5 G5 F5 | E5 E5 G5 E5 C6 B5 A5 G5 | F#5 - D#5 - B4 - - - |
        E5 E5 G5 E5 A5 E5 B5 A5 | C6 - B5 - A5 - G5 - | F5 - E5 - D#5 - F#5 - | E5 - - - - - - - |` },
      { wave: 'square', vol: 0.07, notes: `
        E2 . E2 E2 . E2 E2 . | F2 . F2 F2 . F2 F2 . | E2 . E2 E2 . E2 E2 . | B1 . B1 B1 . B1 D#2 . |` },
      { wave: 'triangle', vol: 0.2, notes: `
        E3 - - - E3 - - - | F3 - - - F3 - - - | E3 - - - A2 - - - | B2 - - - B2 - - - |` },
      { wave: 'drums', vol: 0.18, notes: `k h s h k k s h | k h s h k k s s |` },
    ],
  },

  ending: {
    bpm: 108,
    channels: [
      { wave: 'square', vol: 0.08, notes: `
        C5 - E5 - G5 - C6 - | B5 - G5 - E5 - G5 - | A5 - F5 - C5 - F5 - | G5 - - - - - - - |
        C5 - E5 - G5 - E6 - | D6 - C6 - B5 - A5 - | G5 - F5 - E5 - D5 - | C5 - - - - - - - |` },
      { wave: 'triangle', vol: 0.22, notes: `
        C3 - G3 - C3 - G3 - | E3 - B3 - E3 - B3 - | F3 - C4 - F3 - C4 - | G3 - D4 - G3 - B3 - |` },
      { wave: 'drums', vol: 0.12, notes: `k . h . s . h . | k . h h s . h . |` },
    ],
  },
};
