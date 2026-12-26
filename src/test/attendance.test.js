import { describe, it, expect } from 'vitest'
import {
  attendanceStreak, canMiss, mustAttend, percentage, projectPercent, summarize, toCSV,
} from '../lib/attendance'

const entries = [
  { id: '1', subject_id: 's1', date: '2026-12-20', status: 'present' },
  { id: '2', subject_id: 's2', date: '2026-12-20', status: 'absent' },
  { id: '3', subject_id: 's1', date: '2026-12-21', status: 'late' },
  { id: '4', subject_id: 's2', date: '2026-12-21', status: 'present' },
  { id: '5', subject_id: 's1', date: '2026-12-22', status: 'present' },
  { id: '6', subject_id: 's2', date: '2026-12-22', status: 'present' },
]

describe('attendance calculations', () => {
  it('computes percentages and counts', () => {
    expect(percentage(0, 0)).toBe(100)
    expect(percentage(3, 4)).toBe(75)
    const s = summarize(entries)
    expect(s).toMatchObject({ present: 4, late: 1, absent: 1, delivered: 6, attended: 5 })
    expect(s.percent).toBe(83.3)
    expect(summarize(entries, 's1')).toMatchObject({ present: 2, late: 1, absent: 0, delivered: 3 })
  })

  it('computes canMiss and mustAttend accurately', () => {
    expect(canMiss(80, 100, 75)).toBe(6)
    expect(mustAttend(70, 100, 75)).toBe(20)
    expect(canMiss(75, 100, 75)).toBe(0)
    expect(mustAttend(80, 100, 75)).toBe(0)
  })

  it('projects attendance after planned skips', () => {
    expect(projectPercent(80, 100, 8, 10)).toBe(80)
    expect(projectPercent(80, 100, 5, 10)).toBe(77.3)
  })

  it('computes clean-day streak ending at today or yesterday', () => {
    const day = (offset) => {
      const d = new Date()
      d.setDate(d.getDate() + offset)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    const recent = [
      { id: '1', date: day(-2), status: 'present' },
      { id: '2', date: day(-2), status: 'present' },
      { id: '3', date: day(-1), status: 'late' },
      { id: '4', date: day(-1), status: 'present' },
      { id: '5', date: day(0), status: 'present' },
    ]
    expect(attendanceStreak(recent)).toBe(3)
    expect(attendanceStreak([...recent, { id: '6', date: day(0), status: 'absent' }])).toBe(0)
  })

  it('exports properly escaped CSV', () => {
    const csv = toCSV(entries.slice(0, 2), [{ id: 's1', name: 'Data, Structures', code: 'CS-201' }, { id: 's2', name: 'DBMS', code: 'CS-204' }])
    expect(csv).toContain('"Data, Structures"')
    expect(csv).toContain('"2026-12-20","DBMS","CS-204","absent"')
  })
})
