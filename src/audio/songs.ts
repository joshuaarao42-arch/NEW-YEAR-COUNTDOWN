/**
 * Traditional, public-domain melodies, written out as [note, beats]. Everything
 * is played by a small synth, so the site ships no audio files.
 */
export interface Song { title: string; bpm: number; beatsPerBar: number; pickup?: number; melody: [string, number][]; chords: string[] }

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** `C4:1.5` is a dotted quarter, `R` a rest. `shift` moves the tune by semitones. */
const parse = (s: string, shift = 0): [string, number][] =>
  s.trim().split(/\s+/).map((t) => {
    const [n, d] = t.split(':'), m = /^([A-G]#?)(\d)$/.exec(n)
    const k = m ? NAMES.indexOf(m[1]) + Number(m[2]) * 12 + shift : 0
    return [m ? `${NAMES[k % 12]}${Math.floor(k / 12)}` : n, Number(d ?? 1)]
  })
const bars = (s: string) => s.trim().split(/\s+/)

/** Traditional Scottish; words by Robert Burns, 1788. */
const auldLangSyne: Song = {
  title: 'Auld Lang Syne', bpm: 92, beatsPerBar: 4, pickup: 1,
  melody: parse(`
    G3 C4:1.5 C4:.5 C4 E4 D4:1.5 C4:.5 D4 E4 C4:1.5 C4:.5 E4 G4 A4:3
    A4 G4:1.5 E4:.5 E4 C4 D4:1.5 C4:.5 D4 E4 C4:1.5 A3:.5 A3 G3 C4:3
    A4 G4:1.5 E4:.5 E4 C4 D4:1.5 C4:.5 D4 A4 G4:1.5 E4:.5 E4 G4 A4:3
    C5 G4:1.5 E4:.5 E4 C4 D4:1.5 C4:.5 D4 E4 C4:1.5 A3:.5 A3 G3 C4:3`),
  chords: ['C', 'G', 'C', 'F', 'C', 'G', 'F', 'C', 'C', 'G', 'C', 'F', 'C', 'G', 'F', 'C'],
}

/** Traditional Filipino. The first song most Filipino children learn. */
const bahayKubo: Song = {
  title: 'Bahay Kubo', bpm: 126, beatsPerBar: 3, pickup: 1,
  melody: parse(`
    G4 C5:2 D5 B4:2 G4 A4:2 C5 G4:2 E4:.5 F4:.5 G4 A4 G4 F4:2 B4:.5 C5:.5
    D5 E5 D5 C5:2 G4:.5 G4:.5 C5:2 D5:.5 C5:.5 B4:2 D5:.5 C5:.5 A4:.5 A4:.5 B4 A4 G4:2 G4 A4:2 A4
    B4:1.5 A4:.5 G4 C5:5 G4 C5:1.5 D5:.5 C5 B4:2 G4 A4 A4:.5 B4:.5 A4 G4:2 E4:.5 F4:.5
    G4 A4 G4 F4:2 B4:.5 C5:.5 D5 E5 D5 C5:1.5 G4:.5 G4 C5:1.5 D5:.5 C5 B4:2 B4
    A4 A4 B4 G4:2 G4:.5 G4:.5 A4 A4 A4 B4 B4 B4 B4:.5 B4:.5 A4 B4 C5:5`),
  chords: ['C', 'G', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'G', 'F', 'C', 'F', 'G', 'C', 'C', 'C', 'G', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'G', 'F', 'C', 'F', 'G', 'G', 'C', 'C'],
}

/** Traditional Tagalog. A butterfly in her best saya. */
const paruParongBukid: Song = {
  title: 'Paru-parong Bukid', bpm: 148, beatsPerBar: 3, pickup: 2,
  melody: parse(`
    D5:.5 D5:.5 D5:.5 D5:.5 E5:2 D5:2 G5 G5 G5 F#5:.5 G5:.5 A5:2 D5:.5 D5:.5 D5:.5 D5:.5
    E5:2 D5:2 A5 A5 A5 G5:.5 A5:.5 B5:2 D5:.5 D5:.5 D5:.5 D5:.5
    E5:2 D5:2 G5 G5 G5 F#5:.5 F5:.5 E5 E5:1.5 F#5:.5 G5:.5 A5:.5
    B5 D5 G5 F#5:.5 F#5:.5 E5 F#5 G5:4 D5 D5
    C6 C6:.5 B5:.5 A5:2 D5 D5 B5 B5:.5 A5:.5 G5 R G5:.5 A5:.5 G5:.5 E5:.5
    G5:2 F#5:2 E5 F#5 E5 D5:.5 C#5:.5 D5:2 D5 D5
    C6 C6:.5 B5:.5 A5:2 B5 C6 D6 D6:.5 C6:.5 B5 E5:1.5 F#5:.5 G5:.5 A5:.5
    B5 D5 G5 F#5:.5 F#5:.5 E5 F#5 G5:4 R:2`, -7),
  chords: bars('C C G G G G C C C C F F C G C C G G C C G G C C G G C F C G C C'),
}

/** Traditional Tagalog. Up the papaya tree with a basket. */
const leronLeronSinta: Song = {
  title: 'Leron, Leron Sinta', bpm: 98, beatsPerBar: 2, pickup: 0.5,
  melody: ((verse) => [...verse, ...verse])(parse(`
    E4:.5 E4:.75 D4:.25 C#4:.5 D4:.5 E4 R:.5 E4:.5 F#4:.5 E4:.5 D4:.5 E4:.5 D4 R:.5
    D4:.5 D4:.75 C#4:.25 B3:.5 C#4:.5 D4 R:.5 E4:.5 E4:.5 F#4:.5 E4:.5 D4:.5 C#4 R:.5
    E4:.5 E4:.5 D4:.5 C#4:.5 D4:.5 E4 R:.5 C#4:.5 C#4:.5 C#4:.5 D4:.75 E4:.25 F#4 R:.5
    F#4:.5 F#4:.5 A4:.5 G#4:.5 F#4:.5 E4 R:.5 A4:.5 G#4:.5 G#4:.5 F#4:.5 G#4:.5 A4 R:.5`, 3)),
  chords: bars('C C G G G G G C C C C F F C G C C C G G G G G C C C C F F C G C'),
}

/** Traditional Tagalog. Four beggars throw a party in San Roque. */
const doonPoSaAmin: Song = {
  title: 'Doon Po sa Amin', bpm: 96, beatsPerBar: 3,
  melody: parse(`
    R F4:.5 G4:.5 F4:.5 D#4:.5 D4:.75 F4:.25 A#4:2 D5:1.5 A#4:.5 F4:.5 D4:.5 F4:.75 F4:.25 D#4:2
    C5:1.5 D5:.5 C5:.5 G4:.5 A#4 A4:2 G4:.75 F#4:.25 G4:.5 A4:.5 G4 F4:2 R
    R F4:.5 G4:.5 F4:.5 D#4:.5 D4:.75 F4:.25 A#4:2 D5:1.5 B4:.5 G4:.5 F4:.5 D#4:.75 G4:.25 C5:2
    D#4:1.5 G4:.5 C5:.5 D#4:.5 D4:.75 F4:.25 A#4:1.5 A4:.5 D5:.5 C5:.5 G4 A4 A#4:3`, 2),
  chords: bars('C C C Dm Dm G Dm G C C A Dm Dm C G C'),
}

/** Traditional Ilocano courting song. */
const pamulinawen: Song = {
  title: 'Pamulinawen', bpm: 104, beatsPerBar: 2,
  melody: parse(`
    A#4:.75 C5:.25 A#4:.5 G#4:.5 G4:1.5 G4:.5 A#4:.5 A#4:.5 G#4:.5 G4:.5 F4:2
    G#4:.75 A#4:.25 G#4:.5 G4:.5 F4:1.5 A#4:.5 D5:.5 D5:.25 D5:.25 C5:.5 C5:.5 A#4:2
    A#4:.75 C5:.25 A#4:.5 G#4:.5 G4:1.5 G4:.5 G4:.5 G4:.25 G4:.25 G#4:.5 A#4:.5 C5:2
    C5:1.5 A#4:.25 A4:.25 A#4:1.5 A#4:.5 D5:.5 D5:.25 D5:.25 C5:.5 D5:.5 D#5:1.5 A#4:.5
    D#5:.5 D#5:.5 D#5:.5 D#5:.25 F5:.25 D#5:.5 D5 C5:.25 A#4:.25 C5:.5 C5:.25 C5:.25 C5:.75 D5:.25 C5:.5 A#4 G4:.5
    A#4:.5 A#4:.5 A#4:.5 A#4:.25 A#4:.25 A#4:1.5 G4:.5 A#4:.75 A#4:.25 A#4:.75 C5:.25 D5 C5:.75 C5:.25
    D5:.5 D5:.5 D5:.5 D5:.25 C5:.25 D#5:.5 D5 G#4:.25 A#4:.25 C5:.5 C5:.25 C5:.25 C5:.75 D5:.25 C5:.5 A#4:1.5
    C5:1.5 A#4:.25 A4:.25 A#4:.5 A#4 A#4:.5 D5:.5 D5:.25 D5:.25 C5:.5 D5:.5 D#5:2`, -3),
  chords: bars('C C C G G G G G C C C F F C G C C G F C C C C G G G F C F C G C'),
}

/** Traditional Hiligaynon. A goodbye, sung softly. */
const dandansoy: Song = {
  title: 'Dandansoy', bpm: 92, beatsPerBar: 3, pickup: 2,
  melody: parse(`
    E4 E4 E5:2 B4:.5 C5:.5 A4:2 E4:.5 F4:.5 D4:4 E4 E4
    D5:2 B4 E5:2 B4:.5 C5:.5 A4:4 E4 E4
    A4:2 A4:.5 A4:.5 C#5:2 D5:.5 E5:.5 D5:4 F4 D4
    E4:2 E4:.5 E4:.5 G#4:2 A4:.5 B4:.5 A4:6`),
  chords: bars('Am Am Dm E E Am Am Am A A Dm Dm Am E Am Am'),
}

/** Traditional Hiligaynon lullaby. Counted in eighth notes. */
const iliIli: Song = {
  title: 'Ili-ili, Tulog Anay', bpm: 124, beatsPerBar: 3,
  melody: ((verse) => [...verse, ...verse])(parse(`
    B3 E4 G4 B4:3 E5 B4 A4 G4:3 R:.5 B4:.5 A4 G4 F#4:3 A4 C5 B4 E4:3
    G4 F#4 G4 C5:3 R:.5 A4:.5 B4 C5 B4:3 B3 E4 B4 A4:3 G4 F#4 B4 E4:3`, 5)),
  chords: ((verse) => [...verse, ...verse])(bars('Am Am Am Am Am E E Am Am Dm Dm Am Am Dm E Am')),
}

export const PLAYLIST = [bahayKubo, paruParongBukid, leronLeronSinta, dandansoy, pamulinawen, doonPoSaAmin, iliIli, auldLangSyne]
export const MIDNIGHT_SONG = PLAYLIST.indexOf(auldLangSyne)

export function freq(n: string) {
  const m = /^([A-G]#?)(\d)$/.exec(n)
  if (!m) return 0
  return 440 * 2 ** ((NAMES.indexOf(m[1]) + (Number(m[2]) + 1) * 12 - 69) / 12)
}
export const CHORDS: Record<string, string[]> = {
  C: ['C3', 'E3', 'G3', 'C4'], F: ['F3', 'A3', 'C4', 'F4'], G: ['G2', 'B2', 'D3', 'G3'],
  A: ['A2', 'C#3', 'E3', 'A3'], Am: ['A2', 'C3', 'E3', 'A3'], Dm: ['D3', 'F3', 'A3', 'D4'], E: ['E3', 'G#3', 'B3', 'E4'],
}
