import { useEffect, useMemo, useState } from 'react'
import { Download, Loader2, Search, Trash2 } from 'lucide-react'
import { formatDate, STYLES, toCSV } from '../lib/attendance'
import { useDebounce } from '../lib/hooks'
import { deleteEntry, loadEntriesPage, PAGE_SIZE } from '../lib/store'
import EmptyState from './EmptyState'

export default function HistoryPanel({ data, user, onRefresh, onToast }) {
  const { subjects, entries, totalEntries, hasMore: initialHasMore } = data
  const [rows, setRows] = useState(entries)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(Boolean(initialHasMore))
  const [loadingMore, setLoadingMore] = useState(false)
  const [query, setQuery] = useState('')
  const [fromDate, setFromDate] = useState('')
  const debouncedQuery = useDebounce(query, 250)
  const byId = Object.fromEntries(subjects.map((s) => [s.id, s]))

  useEffect(() => {
    setRows(entries)
    setPage(0)
    setHasMore(Boolean(initialHasMore))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries])

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    return rows.filter((e) => {
      if (fromDate && e.date < fromDate) return false
      if (!q) return true
      const s = byId[e.subject_id]
      return [s?.name, s?.code, e.status, e.date].some((v) => String(v || '').toLowerCase().includes(q))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, debouncedQuery, fromDate, subjects])

  async function loadMore() {
    const next = page + 1
    setLoadingMore(true)
    try {
      const result = await loadEntriesPage(user, next, PAGE_SIZE)
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id))
        return [...prev, ...result.rows.filter((r) => !seen.has(r.id))]
      })
      setPage(next)
      setHasMore(result.hasMore)
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setLoadingMore(false)
    }
  }

  function exportCSV() {
    const csv = toCSV(filtered, subjects)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `attendex-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    onToast(`Exported ${filtered.length} records`)
  }

  return (
    <section className="card p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-bold">Attendance history</h3>
          <p className="text-xs text-neutral-500 mt-0.5">{totalEntries ?? rows.length} total records · paginated loading</p>
        </div>
        <button onClick={exportCSV} disabled={!filtered.length}
          className="flex items-center justify-center gap-1.5 text-xs font-semibold bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 rounded-xl px-3.5 py-2 transition">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-2 mb-4">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subject, code, or status…"
            className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl pl-9 pr-3 py-2.5 text-sm placeholder:text-neutral-600"
            aria-label="Search attendance history" />
        </div>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
          className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-neutral-300"
          aria-label="From date" />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title={query || fromDate ? 'No matching records' : 'No attendance logged yet'}
          description={query || fromDate ? 'Try a different search term or clear the date filter.' : 'Mark your first class to start building history.'}
        />
      ) : (
        <div className="divide-y divide-white/[0.06] max-h-[420px] overflow-y-auto">
          {filtered.map((e) => {
            const st = STYLES[e.status] || STYLES.present
            const s = byId[e.subject_id]
            return (
              <div key={e.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.dot}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{s?.name || 'Deleted subject'}</p>
                    <p className="text-[11px] text-neutral-500">{formatDate(e.date)} · {s?.code || '—'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${st.bg} ${st.text}`}>{st.label}</span>
                  <button
                    onClick={async () => {
                      try { await deleteEntry(e.id, user); await onRefresh(); onToast('Entry removed') }
                      catch (err) { onToast(err.message, 'error') }
                    }}
                    className="text-neutral-600 hover:text-red-400 transition" aria-label="Delete entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {hasMore && !query && !fromDate && (
        <button onClick={loadMore} disabled={loadingMore}
          className="mt-4 w-full flex items-center justify-center gap-2 text-xs font-semibold text-neutral-300 hover:text-[#FF9500] bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] rounded-xl py-2.5 transition">
          {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Load older records
        </button>
      )}
    </section>
  )
}
