import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHORDS, freq, MIDNIGHT_SONG, PLAYLIST } from '../src/audio/songs.ts'

for (const s of PLAYLIST)
  test(`${s.title}: the melody fills its bars and every note can be played`, () => {
    const beats = s.melody.reduce((n, [, d]) => n + d, 0) - (s.pickup ?? 0)
    // The last bar may stop short, to leave room for a pickup.
    const short = s.chords.length * s.beatsPerBar - beats
    assert.ok(short >= 0 && short < s.beatsPerBar, `${beats} beats for ${s.chords.length} bars of ${s.beatsPerBar}`)
    for (const [n] of s.melody) if (n !== 'R') assert.ok(freq(n) > 120 && freq(n) < 1200, n)
    for (const c of s.chords) assert.ok(CHORDS[c], c)
  })

test('midnight plays Auld Lang Syne', () => assert.equal(PLAYLIST[MIDNIGHT_SONG].title, 'Auld Lang Syne'))
