import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brief, countdown, digits, isNewYearsDay, spoken, zoneLabel } from '../src/lib/countdown.ts'

/** Node re-reads TZ whenever it is assigned, so each case can use its own zone. */
const inZone = (tz: string, fn: () => void) => { const old = process.env.TZ; process.env.TZ = tz; try { fn() } finally { process.env.TZ = old } }

// The instant 2027 begins in each place, worked out independently in UTC.
const MIDNIGHTS: [string, string, string][] = [
  ['Asia/Manila', '2026-12-31T16:00:00Z', 'GMT+8'],
  ['Asia/Shanghai', '2026-12-31T16:00:00Z', 'GMT+8'],
  ['Pacific/Kiritimati', '2026-12-31T10:00:00Z', 'GMT+14'],
  ['Pacific/Auckland', '2026-12-31T11:00:00Z', 'GMT+13'],
  ['Asia/Kolkata', '2026-12-31T18:30:00Z', 'GMT+5:30'],
  ['Asia/Kathmandu', '2026-12-31T18:15:00Z', 'GMT+5:45'],
  ['Europe/London', '2027-01-01T00:00:00Z', 'GMT+0'],
  ['America/St_Johns', '2027-01-01T03:30:00Z', 'GMT-3:30'],
  ['America/New_York', '2027-01-01T05:00:00Z', 'GMT-5'],
  ['America/Los_Angeles', '2027-01-01T08:00:00Z', 'GMT-8'],
  ['Pacific/Pago_Pago', '2027-01-01T11:00:00Z', 'GMT-11'],
]

for (const [tz, utc, label] of MIDNIGHTS)
  test(`2027 begins at the right instant in ${tz}`, () => inZone(tz, () => {
    const t = Date.parse(utc)
    for (const from of ['2026-12-25T01:35:00Z', '2026-06-15T12:00:00Z', '2026-01-02T12:00:00Z']) assert.equal(countdown(Date.parse(from)).target, t)
    assert.equal(zoneLabel(t), label)
    assert.equal(digits(countdown(t - 1000)), '01')
    assert.equal(digits(countdown(t - 1)), '01', 'still 1 until the very end')
    assert.equal(isNewYearsDay(t - 1), false)
    assert.equal(isNewYearsDay(t), true)
  }))

test('parts match a hand-worked example', () => inZone('Asia/Manila', () => {
  // 25 Dec 2026 09:35:00 to midnight on 1 Jan is 6 d 14 h 25 min.
  const c = countdown(Date.parse('2026-12-25T09:35:00+08:00'))
  assert.equal(digits(c), '06:14:25:00')
  assert.equal(c.year, 2027)
}))

test('every second of the last day counts down by exactly one', () => inZone('Asia/Manila', () => {
  const t = Date.parse('2027-01-01T00:00:00+08:00')
  for (let s = 90000; s > 0; s--) {
    const c = countdown(t - s * 1000)
    assert.equal(c.total, s)
    assert.equal(c.days * 86400 + c.hours * 3600 + c.minutes * 60 + c.seconds, s)
  }
}))

test('real elapsed time is kept across a daylight saving change', () => inZone('America/New_York', () => {
  const from = Date.parse('2026-10-31T00:00:00-04:00')
  assert.equal(countdown(from).total, (Date.parse('2027-01-01T00:00:00-05:00') - from) / 1000)
}))

test('after the celebration it counts to the following year', () => inZone('Asia/Manila', () => {
  const c = countdown(Date.parse('2027-01-02T00:00:00+08:00'))
  assert.equal(c.year, 2028)
  assert.equal(c.days, 364)
  assert.equal(isNewYearsDay(Date.parse('2027-01-02T00:00:00+08:00')), false)
}))

test('units that have run out are not shown', () => inZone('Asia/Manila', () => {
  const t = Date.parse('2027-01-01T00:00:00+08:00')
  const at = (left: number) => { const c = countdown(t - left * 1000); return [digits(c), brief(c), spoken(c).replace(' until 2027', '')] }
  assert.deepEqual(at(86400), ['01:00:00:00', '1d 00:00:00', '1 day'])
  assert.deepEqual(at(86399), ['23:59:59', '23:59:59', '23 hours, 59 minutes and 59 seconds'])
  assert.deepEqual(at(10812), ['03:00:12', '03:00:12', '3 hours and 12 seconds'])
  assert.deepEqual(at(3600), ['01:00:00', '01:00:00', '1 hour'])
  assert.deepEqual(at(3599), ['59:59', '59:59', '59 minutes and 59 seconds'])
  assert.deepEqual(at(60), ['01:00', '01:00', '1 minute'])
  assert.deepEqual(at(59), ['59', '59s', '59 seconds'])
  assert.deepEqual(at(1), ['01', '1s', '1 second'])
  assert.deepEqual(at(0.0004), ['01', '1s', '1 second'])
}))
