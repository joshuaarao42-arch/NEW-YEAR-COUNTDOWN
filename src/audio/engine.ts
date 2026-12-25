import { CHORDS, freq, MIDNIGHT_SONG, PLAYLIST } from './songs'

/** Everything you hear is synthesised here, after the visitor presses start. */
class Sound {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private music!: GainNode
  /** A darker route into the music, for plucked strings. */
  private soft!: BiquadFilterNode
  private sfx!: GainNode
  private echo!: GainNode
  private noise!: AudioBuffer
  private muted = false
  private timer = 0
  private song = 0
  /** Called with the title whenever a song begins. */
  onSong: (title: string) => void = () => {}
  private lastBoom = 0
  private lastLaunch = 0
  private hushed = false

  /** Must be called from a click or key press. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const c = (this.ctx = new Ctx())
    this.master = c.createGain()
    this.master.gain.value = this.muted ? 0 : 0.85
    const limit = c.createDynamicsCompressor()
    limit.threshold.value = -14
    limit.ratio.value = 6
    this.master.connect(limit).connect(c.destination)

    this.music = c.createGain(); this.music.gain.value = 0.34
    this.sfx = c.createGain(); this.sfx.gain.value = 0.8
    this.music.connect(this.master); this.sfx.connect(this.master)

    this.soft = c.createBiquadFilter(); this.soft.type = 'lowpass'; this.soft.frequency.value = 2600
    this.soft.connect(this.music)

    // A short feedback echo stands in for sound carrying down the street.
    this.echo = c.createGain(); this.echo.gain.value = 0.3
    const delay = c.createDelay(1); delay.delayTime.value = 0.31
    const fb = c.createGain(); fb.gain.value = 0.36
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400
    this.echo.connect(delay).connect(lp).connect(fb).connect(delay)
    lp.connect(this.master)

    const len = c.sampleRate * 2
    this.noise = c.createBuffer(1, len, c.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1

    this.wind()
    this.playSong(c.currentTime + 0.5)
    document.addEventListener('visibilitychange', () => { if (document.hidden) void c.suspend(); else void c.resume() })
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05)
  }

  /** Night air: filtered noise that slowly breathes. */
  private wind() {
    const c = this.ctx!
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = 0.6
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6
    const g = c.createGain(); g.gain.value = 0.035
    const lfo = c.createOscillator(); lfo.frequency.value = 0.17
    const depth = c.createGain(); depth.gain.value = 0.018
    lfo.connect(depth).connect(g.gain)
    const sweep = c.createGain(); sweep.gain.value = 160
    lfo.connect(sweep).connect(bp.frequency)
    src.connect(bp).connect(g).connect(this.master)
    src.start(); lfo.start()
  }

  private tone(f: number, at: number, dur: number, vol: number, type: OscillatorType, out: AudioNode, wet = false) {
    const c = this.ctx!
    const o = c.createOscillator(), g = c.createGain()
    o.type = type
    o.frequency.value = f
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(vol, at + 0.008)
    g.gain.exponentialRampToValueAtTime(vol * 0.35, at + dur * 0.4)
    g.gain.exponentialRampToValueAtTime(0.0006, at + dur)
    o.connect(g).connect(out)
    if (wet) g.connect(this.echo)
    o.start(at); o.stop(at + dur + 0.02)
  }

  /** Schedules one song, then queues the next as it ends. */
  private playSong(at: number) {
    const s = PLAYLIST[this.song++ % PLAYLIST.length]
    this.onSong(s.title)
    const beat = 60 / s.bpm
    const events: { t: number; go: (at: number) => void }[] = []
    let t = 0
    for (const [n, d] of s.melody) {
      const f = freq(n)
      if (f) events.push({ t: t * beat, go: (x) => {
        // Rondalla style: the bandurria picks once, then trembles through long notes.
        const len = d * beat, step = 0.085
        this.tone(f, x, Math.max(0.35, len * 0.9), 0.2, 'triangle', this.music, true)
        this.tone(f * 2, x, 0.22, 0.09, 'sawtooth', this.soft)
        if (len > 0.6) for (let k = 1; k * step < len - 0.05; k++) this.tone(f, x + k * step, 0.16, 0.075, 'triangle', this.soft)
      } })
      t += d
    }
    s.chords.forEach((name, bar) => {
      const notes = CHORDS[name]
      const steps = s.beatsPerBar === 3 ? [0, 2, 3, 1, 3, 2] : [0, 2, 1, 3]
      const len = s.beatsPerBar / steps.length
      steps.forEach((k, i) => events.push({ t: ((s.pickup ?? 0) + bar * s.beatsPerBar + i * len) * beat, go: (x) => this.tone(freq(notes[k]), x, len * beat * 1.9, i ? 0.07 : 0.12, 'triangle', this.music) }))
    })
    events.sort((a, b) => a.t - b.t)
    const end = at + Math.max(t, s.chords.length * s.beatsPerBar) * beat
    let i = 0
    window.clearInterval(this.timer)
    this.timer = window.setInterval(() => {
      const c = this.ctx!
      while (i < events.length && at + events[i].t < c.currentTime + 0.35) { events[i].go(Math.max(c.currentTime, at + events[i].t)); i++ }
      if (i >= events.length && c.currentTime > end - 0.3) this.playSong(end + 1.6)
    }, 90)
  }

  nextSong() { if (this.ctx) this.playSong(this.ctx.currentTime + 0.25) }

  private burst(dur: number, vol: number, from: number, to: number, pan: number, type: BiquadFilterType = 'lowpass') {
    const c = this.ctx!
    const now = c.currentTime
    const src = c.createBufferSource(); src.buffer = this.noise
    const f = c.createBiquadFilter(); f.type = type
    f.frequency.setValueAtTime(from, now); f.frequency.exponentialRampToValueAtTime(to, now + dur)
    const g = c.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0006, now + dur)
    const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan))
    src.connect(f).connect(g).connect(p).connect(this.sfx)
    src.start(now, Math.random()); src.stop(now + dur)
  }

  private get ok() { return !!this.ctx && !this.muted && this.ctx.state === 'running' }

  launch(pan: number) {
    if (!this.ok) return
    const c = this.ctx!, now = c.currentTime
    if (now - this.lastLaunch < 0.09) return
    this.lastLaunch = now
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner()
    o.type = 'square'
    o.frequency.setValueAtTime(320 + Math.random() * 120, now)
    o.frequency.exponentialRampToValueAtTime(1300 + Math.random() * 500, now + 0.75)
    g.gain.setValueAtTime(0.012, now); g.gain.exponentialRampToValueAtTime(0.0005, now + 0.8)
    p.pan.value = Math.max(-0.8, Math.min(0.8, pan))
    o.connect(g).connect(p).connect(this.sfx)
    o.start(now); o.stop(now + 0.82)
  }

  boom(size: number, pan: number) {
    if (!this.ok) return
    const c = this.ctx!, now = c.currentTime
    const big = size > 0.6
    if (now - this.lastBoom < 0.05 && !big) return
    this.lastBoom = now
    this.burst(big ? 1.6 : 0.75, big ? 0.6 : 0.26, big ? 1100 : 1700, big ? 60 : 130, pan)
    const o = c.createOscillator(), g = c.createGain()
    o.frequency.setValueAtTime(big ? 92 : 130, now); o.frequency.exponentialRampToValueAtTime(34, now + 0.5)
    g.gain.setValueAtTime(big ? 0.6 : 0.24, now); g.gain.exponentialRampToValueAtTime(0.0006, now + (big ? 0.9 : 0.45))
    o.connect(g).connect(this.sfx); o.start(now); o.stop(now + 1)
  }

  crackle(size: number) {
    if (!this.ok) return
    const n = size > 0.6 ? 26 : 13
    for (let i = 0; i < n; i++) window.setTimeout(() => { if (this.ok) this.burst(0.05, 0.11, 6500, 3000, Math.random() - 0.5, 'highpass') }, 350 + Math.random() * 1300)
  }

  private run(notes: string[], gap: number, vol: number, dur = 0.7) {
    if (!this.ok) return
    const now = this.ctx!.currentTime
    notes.forEach((n, i) => this.tone(freq(n), now + i * gap, dur, vol, 'triangle', this.sfx, true))
  }
  sparkle() { this.run(['C6', 'E6', 'G6', 'C7', 'E7', 'G7', 'C8'], 0.055, 0.11, 0.9) }
  shimmer() { this.run(['C5', 'G5', 'E5', 'C6', 'G5', 'E6', 'C6', 'G6', 'E6', 'C7'], 0.08, 0.1) }
  fruit(i: number) { this.run([['C5', 'E5', 'G5'], ['D5', 'G5', 'B5'], ['E5', 'G5', 'C6'], ['G5', 'C6', 'E6']][i % 4], 0.12, 0.14, 1.2) }
  note(i: number) { this.run([['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7'][i % 11]], 0, 0.1) }
  /** Lechon skin: a handful of dry snaps. */
  crunch() {
    if (!this.ok) return
    for (let i = 0; i < 7; i++) window.setTimeout(() => { if (this.ok) this.burst(0.04 + Math.random() * 0.05, 0.2, 4200, 1100, 0, 'bandpass') }, i * 38 + Math.random() * 30)
  }
  splash() { if (this.ok) this.burst(0.3, 0.13, 1500, 380, 0, 'bandpass') }

  /** Jeepney (0) and tricycle (1) horns. */
  beep(i: number) {
    if (!this.ok) return
    const now = this.ctx!.currentTime
    for (const [k, f] of (i ? [[0, 620], [0.14, 620]] : [[0, 392], [0.16, 494], [0.32, 587], [0.5, 494]]) as [number, number][]) { this.tone(f, now + k, i ? 0.12 : 0.2, 0.09, 'square', this.sfx); this.tone(f * 1.26, now + k, i ? 0.12 : 0.2, 0.05, 'square', this.sfx) }
  }

  /** Torotot: a crowd of paper horns, none of them in tune. */
  private torotot(at: number) {
    const c = this.ctx!
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner()
    const pitch = 230 + Math.random() * 210, dur = 0.35 + Math.random() * 0.8
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(pitch * 0.8, at); o.frequency.linearRampToValueAtTime(pitch, at + 0.07); o.frequency.linearRampToValueAtTime(pitch * 0.94, at + dur)
    f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 500; f.Q.value = 1.4
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.075, at + 0.05); g.gain.setValueAtTime(0.075, at + dur - 0.08); g.gain.linearRampToValueAtTime(0, at + dur)
    p.pan.value = Math.random() * 1.6 - 0.8
    o.connect(f).connect(g).connect(p).connect(this.sfx)
    o.start(at); o.stop(at + dur + 0.02)
  }

  /** A church bell: inharmonic partials with a long tail. */
  bell(delay: number, vol = 1) {
    if (!this.ok) return
    const at = this.ctx!.currentTime + delay
    for (const [ratio, v, d] of [[0.5, 0.16, 4.2], [1, 0.2, 3.4], [1.2, 0.09, 2.6], [1.5, 0.07, 2], [2, 0.08, 1.6], [2.74, 0.04, 1]]) this.tone(196 * ratio, at, d, v * vol, 'sine', this.sfx, true)
  }

  /** The last ten seconds, rising towards zero. */
  tick(n: number) {
    if (!this.ok) return
    const now = this.ctx!.currentTime
    this.tone(n <= 3 ? 880 : 587, now, 0.16, 0.16, 'square', this.sfx, true)
    this.tone(n <= 3 ? 220 : 147, now, 0.3, 0.3, 'triangle', this.sfx)
  }

  /** Fade the music out for the final seconds. */
  hush(on: boolean) {
    if (!this.ctx || on === this.hushed) return
    this.hushed = on
    this.music.gain.setTargetAtTime(on ? 0 : 0.34, this.ctx.currentTime, on ? 0.6 : 0.2)
  }

  midnight(bells: boolean) {
    if (!this.ctx) return
    if (bells) for (let i = 0; i < 12; i++) this.bell(i * 1.15, 0.75)
    for (let i = 0; i < 46; i++) this.torotot(this.ctx.currentTime + 0.05 + Math.pow(Math.random(), 1.4) * 9)
    this.song = MIDNIGHT_SONG
    this.playSong(this.ctx.currentTime + (bells ? 3 : 0.8))
  }

  blip() { if (this.ok) this.tone(660, this.ctx!.currentTime, 0.045, 0.018, 'square', this.sfx) }
  click() { this.run(['E5', 'B5'], 0.05, 0.08, 0.2) }
}

export const sound = new Sound()
