import { describe, expect, it } from 'vitest'
import { findCountry } from './countries'
import { fromCsv, mergeStays, toCsv } from './csv'
import { countDays, isIsoDate, toDay, todayIso } from './dates'
import { fileSafe, nameProblem, parseSaved } from './profiles'
import { sampleStays } from './sample'
import { dateProblem, isStay, layoutYear, staysOn, summarize, totalDays, yearsOf, type Stay } from './stays'

const TODAY = '2025-06-15'
let n = 0
const stay = (country: string, start: string, end: string | null, place = ''): Stay => ({
  id: String(n++), country, place, start, end, notes: '',
})

describe('dates', () => {
  it('rejects impossible and malformed dates', () => {
    expect(isIsoDate('2024-02-29')).toBe(true)
    for (const bad of ['2023-02-29', '2024-13-01', '1/2/2024', '']) expect(isIsoDate(bad)).toBe(false)
  })
  it('uses the local calendar day for today', () => {
    expect(todayIso(new Date(2025, 0, 5, 23, 59))).toBe('2025-01-05')
  })
  it('counts shared and nested days once', () => {
    expect(countDays([[1, 5], [5, 8], [2, 3], [20, 20]])).toBe(9)
  })
})

describe('day counting', () => {
  const stays = [stay('FR', '2024-12-30', '2025-01-03'), stay('IT', '2025-01-03', '2025-01-05')]
  it('counts both travel days per country, once in the total', () => {
    const s = summarize(stays, TODAY, null)
    expect(s.map((x) => [x.country.code, x.days])).toEqual([['FR', 5], ['IT', 3]])
    expect(totalDays(stays, TODAY, null)).toBe(7)
  })
  it('splits a stay across new year', () => {
    expect(totalDays(stays, TODAY, 2024)).toBe(2)
    expect(totalDays(stays, TODAY, 2025)).toBe(5)
    expect(summarize(stays, TODAY, 2024)).toHaveLength(1)
  })
  it('counts ongoing and future stays only up to today', () => {
    expect(totalDays([stay('FR', '2025-06-10', null)], TODAY, null)).toBe(6)
    expect(totalDays([stay('FR', '2025-06-14', '2025-06-20')], TODAY, null)).toBe(2)
    expect(summarize([stay('FR', '2025-07-01', '2025-07-05')], TODAY, null)[0].days).toBe(0)
  })
})

describe('lookup and layout', () => {
  it('returns both countries on a travel day, in order', () => {
    const stays = [stay('IT', '2025-01-03', '2025-01-05'), stay('FR', '2025-01-01', '2025-01-03')]
    expect(staysOn(stays, '2025-01-03', TODAY).map((s) => s.country)).toEqual(['FR', 'IT'])
    expect(staysOn(stays, '2025-01-06', TODAY)).toEqual([])
  })
  it('lists gap years', () => {
    expect(yearsOf([stay('FR', '2022-01-01', '2022-01-02'), stay('FR', '2025-01-01', null)], TODAY)).toEqual([2025, 2024, 2023, 2022])
  })
  it('gives real overlaps a second lane but not travel days', () => {
    const { bars, lanes } = layoutYear(
      [stay('FR', '2024-12-20', '2025-01-10'), stay('IT', '2025-01-10', '2025-01-20'), stay('VA', '2025-01-15', '2025-01-16')], 2025, TODAY)
    expect(bars.map((b) => b.lane)).toEqual([0, 0, 1])
    expect(lanes).toBe(2)
    expect(bars[0].from).toBe(toDay('2025-01-01'))
  })
})

describe('validation', () => {
  it('checks date order and open-ended future stays', () => {
    expect(dateProblem('2025-01-02', '2025-01-01', TODAY)).toMatch(/before/)
    expect(dateProblem('2025-07-01', null, TODAY)).toMatch(/Future/)
    expect(dateProblem('2025-01-01', null, TODAY)).toBeNull()
  })
  it('finds countries by name, code and spelling', () => {
    for (const q of ['Türkiye', 'turkey', 'TR', 'TUR']) expect(findCountry(q)?.code).toBe('TR')
    expect(findCountry('USA')?.code).toBe('US')
    expect(findCountry('UK')?.code).toBe('GB')
    expect(findCountry('Narnia')).toBeUndefined()
  })
  it('has a valid sample', () => expect(sampleStays(TODAY).every(isStay)).toBe(true))
})

describe('csv', () => {
  it('round-trips awkward text', () => {
    const s = { ...stay('CI', '2025-01-01', null, 'Abidjan, "Plateau"'), notes: 'line 1\nline 2' }
    const { stays, errors } = fromCsv(toCsv([s]), TODAY)
    expect(errors).toEqual([])
    const { id: _, ...rest } = s
    expect(stays).toEqual([rest])
  })
  it('keeps good rows and reports bad ones by row number', () => {
    const r = fromCsv('\uFEFFCountry,Start,End\nFrance,2025-01-01,2025-01-02\n\nNarnia,2025-01-01,2025-01-02\nItaly,1/2/2025,\n', TODAY)
    expect(r.stays).toHaveLength(1)
    expect(r.errors).toEqual([expect.stringMatching(/^Row 4:.*Narnia/), expect.stringMatching(/^Row 5:.*YYYY-MM-DD/)])
  })
  it('explains a missing column', () => {
    expect(fromCsv('foo,bar\n1,2', TODAY).errors[0]).toMatch(/country, start, end/)
  })
  it('skips duplicates on re-import', () => {
    const s = stay('FR', '2025-01-01', '2025-01-02')
    expect(mergeStays([s], [s, { ...s, start: '2024-01-01' }], () => 'x').added).toBe(1)
  })
})

describe('profiles', () => {
  const s = stay('FR', '2025-01-01', '2025-01-02')
  it('moves stays saved before profiles existed into a first profile', () => {
    const { profiles } = parseSaved(null, JSON.stringify([s]))
    expect(profiles).toEqual([{ id: 'default', name: 'Me', stays: [s] }])
    expect(parseSaved(null, null).profiles[0].stays).toEqual([])
  })
  it('prefers saved profiles and counts unreadable stays', () => {
    const saved = [{ id: 'a', name: 'Ana', stays: [s, { country: '??' }] }, { id: 'b', name: 'Bo', stays: [] }]
    const { profiles, dropped } = parseSaved(JSON.stringify(saved), JSON.stringify([s, s]))
    expect(profiles.map((p) => [p.name, p.stays.length])).toEqual([['Ana', 1], ['Bo', 0]])
    expect(dropped).toBe(1)
  })
  it('refuses damaged data instead of returning an empty list', () => {
    for (const bad of ['{}', '[]', '[null]', '[{"id":"a","name":"A"}]', 'x']) expect(() => parseSaved(bad, null)).toThrow()
  })
  it('requires distinct, non-empty names', () => {
    expect(nameProblem(['Ana', 'Bo'])).toBeNull()
    expect(nameProblem(['Ana', ' ana '])).toMatch(/ana/)
    expect(nameProblem(['Ana', ' '])).toMatch(/needs a name/)
    expect(nameProblem([])).toMatch(/at least one/)
  })
  it('makes safe file names', () => {
    expect(fileSafe('José / Åsa')).toBe('José-Åsa')
    expect(fileSafe('??')).toBe('profile')
  })
})
