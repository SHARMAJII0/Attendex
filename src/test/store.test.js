import { describe, it, expect } from 'vitest'
import {
  addSubject, deleteSubject, enableDemoMode, exportDemoJSON, getSession, getThreshold,
  importDemoJSON, loadData, loadEntriesPage, resetDemo, setThreshold, upsertEntries, upsertEntry,
} from '../lib/store'

const demoUser = { id: 'demo', email: 'demo@attendex.app' }

describe('store (demo mode)', () => {
  it('restores a demo session and loads seeded data with server-style summary', async () => {
    enableDemoMode()
    expect((await getSession()).user.id).toBe('demo')
    const data = await loadData(demoUser, { pageSize: 200 })
    expect(data.subjects.length).toBe(5)
    expect(data.totalEntries).toBe(60)
    expect(data.entries.length).toBe(60)
    expect(data.summary.overall.delivered).toBe(60)
    expect(Object.keys(data.summary.bySubject).length).toBe(5)
  })

  it('upserts idempotently (same subject + date replaces instead of duplicating)', async () => {
    resetDemo()
    await upsertEntry({ subject_id: 's1', date: '2026-12-25', status: 'present' }, demoUser)
    await upsertEntry({ subject_id: 's1', date: '2026-12-25', status: 'absent' }, demoUser)
    const data = await loadData(demoUser)
    const matches = data.entries.filter((e) => e.subject_id === 's1' && e.date === '2026-12-25')
    expect(matches).toHaveLength(1)
    expect(matches[0].status).toBe('absent')
  })

  it('batch-upserts and cascades subject deletion', async () => {
    resetDemo()
    const created = await addSubject({ name: 'Compilers', code: 'CS-303', color: '#10B981' }, demoUser)
    await upsertEntries([
      { subject_id: created.id, date: '2026-12-24', status: 'present' },
      { subject_id: created.id, date: '2026-12-25', status: 'late' },
    ], demoUser)
    let data = await loadData(demoUser)
    expect(data.entries.filter((e) => e.subject_id === created.id)).toHaveLength(2)
    await deleteSubject(created.id, demoUser)
    data = await loadData(demoUser)
    expect(data.subjects.find((s) => s.id === created.id)).toBeUndefined()
    expect(data.entries.filter((e) => e.subject_id === created.id)).toHaveLength(0)
  })

  it('paginates history without loading everything', async () => {
    resetDemo()
    const p0 = await loadEntriesPage(demoUser, 0, 10)
    const p1 = await loadEntriesPage(demoUser, 1, 10)
    expect(p0.rows).toHaveLength(10)
    expect(p1.rows).toHaveLength(10)
    expect(p0.hasMore).toBe(true)
    expect(p0.rows[0].id).not.toBe(p1.rows[0].id)
  })

  it('exports and restores a validated JSON backup', async () => {
    resetDemo()
    const backup = exportDemoJSON()
    expect(JSON.parse(backup).version).toBe(1)
    importDemoJSON(JSON.stringify({ ...JSON.parse(backup), entries: [
      ...JSON.parse(backup).entries,
      { id: 'bad', subject_id: 'unknown', date: '2026-12-25', status: 'present' },
    ] }))
    const data = await loadData(demoUser)
    expect(data.entries).toHaveLength(60) // invalid entry rejected
    expect(() => importDemoJSON('{"hello":1}')).toThrow('Invalid Attendex backup file')
  })

  it('clamps threshold value', () => {
    setThreshold(200)
    expect(getThreshold()).toBe(100)
    setThreshold(0)
    expect(getThreshold()).toBe(1)
    setThreshold(75)
  })
})
