/**
 * Public-domain melodies, written out as [note, beats]. Everything is played by
 * a small synth, so the site ships no audio files.
 */
export interface Song { bpm: number; beatsPerBar: number; pickup?: number; melody: [string, number][]; chords: string[] }

const parse = (s: string): [string, number][] =>
  s.trim().split(/\s+/).map((t) => { const [n, d] = t.split(':'); return [n, Number(d ?? 1)] })

/** Traditional Scottish; words by Robert Burns, 1788. */
const auldLangSyne: Song = {
  bpm: 92, beatsPerBar: 4, pickup: 1,
  melody: parse(`
    G3 C4:1.5 C4:.5 C4 E4 D4:1.5 C4:.5 D4 E4 C4:1.5 C4:.5 E4 G4 A4:3
    A4 G4:1.5 E4:.5 E4 C4 D4:1.5 C4:.5 D4 E4 C4:1.5 A3:.5 A3 G3 C4:3
    A4 G4:1.5 E4:.5 E4 C4 D4:1.5 C4:.5 D4 A4 G4:1.5 E4:.5 E4 G4 A4:3
    C5 G4:1.5 E4:.5 E4 C4 D4:1.5 C4:.5 D4 E4 C4:1.5 A3:.5 A3 G3 C4:3`),
  chords: ['C', 'G', 'C', 'F', 'C', 'G', 'F', 'C', 'C', 'G', 'C', 'F', 'C', 'G', 'F', 'C'],
}

/** Traditional Filipino. The first song most Filipino children learn. */
const bahayKubo: Song = {
  bpm: 126, beatsPerBar: 3, pickup: 1,
  melody: parse(`
    G4 C5:2 D5 B4:2 G4 A4:2 C5 G4:2 E4:.5 F4:.5 G4 A4 G4 F4:2 B4:.5 C5:.5
    D5 E5 D5 C5:2 G4:.5 G4:.5 C5:2 D5:.5 C5:.5 B4:2 D5:.5 C5:.5 A4:.5 A4:.5 B4 A4 G4:2 G4 A4:2 A4
    B4:1.5 A4:.5 G4 C5:5 G4 C5:1.5 D5:.5 C5 B4:2 G4 A4 A4:.5 B4:.5 A4 G4:2 E4:.5 F4:.5
    G4 A4 G4 F4:2 B4:.5 C5:.5 D5 E5 D5 C5:1.5 G4:.5 G4 C5:1.5 D5:.5 C5 B4:2 B4
    A4 A4 B4 G4:2 G4:.5 G4:.5 A4 A4 A4 B4 B4 B4 B4:.5 B4:.5 A4 B4 C5:5`),
  chords: ['C', 'G', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'G', 'F', 'C', 'F', 'G', 'C', 'C', 'C', 'G', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'G', 'F', 'C', 'F', 'G', 'G', 'C', 'C'],
}

export const PLAYLIST = [bahayKubo, auldLangSyne]
export const MIDNIGHT_SONG = 1

const SEMI: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
export function freq(n: string) {
  const m = /^([A-G]#?)(\d)$/.exec(n)
  if (!m) return 0
  return 440 * 2 ** ((SEMI[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12)
}
export const CHORDS: Record<string, string[]> = {
  C: ['C3', 'E3', 'G3', 'C4'], F: ['F3', 'A3', 'C4', 'F4'], G: ['G2', 'B2', 'D3', 'G3'],
}
