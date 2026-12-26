function pastWeekdays(count) {
  const out = []
  const d = new Date()
  while (out.length < count) {
    const day = d.getDay()
    if (day !== 0 && day !== 6) {
      out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
    }
    d.setDate(d.getDate() - 1)
  }
  return out.reverse()
}

export function createDemoData() {
  const days = pastWeekdays(12)
  const subjects = [
    { id: 's1', name: 'Data Structures', code: 'CS-201', teacher: 'Dr. R. Mehta', room: 'Lab 3', color: '#FF9500' },
    { id: 's2', name: 'Database Systems', code: 'CS-204', teacher: 'Prof. A. Kapoor', room: 'Room 204', color: '#10B981' },
    { id: 's3', name: 'Operating Systems', code: 'CS-206', teacher: 'Dr. S. Nair', room: 'Room 108', color: '#6366F1' },
    { id: 's4', name: 'Web Engineering', code: 'CS-209', teacher: 'Prof. V. Sharma', room: 'Lab 1', color: '#EC4899' },
    { id: 's5', name: 'Applied Mathematics', code: 'MA-202', teacher: 'Dr. P. Joshi', room: 'Room 301', color: '#38BDF8' },
  ]

  const patterns = {
    s1: ['present', 'present', 'present', 'absent', 'present', 'present', 'present', 'present', 'late', 'present', 'present', 'present'],
    s2: ['present', 'present', 'absent', 'present', 'present', 'present', 'present', 'absent', 'present', 'present', 'present', 'present'],
    s3: ['present', 'absent', 'present', 'present', 'absent', 'present', 'late', 'present', 'absent', 'present', 'present', 'absent'],
    s4: ['present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present'],
    s5: ['present', 'present', 'absent', 'present', 'present', 'absent', 'present', 'present', 'present', 'absent', 'present', 'present'],
  }

  const entries = []
  let i = 0
  for (const date of days) {
    for (const s of subjects) {
      entries.push({ id: `e${i++}`, subject_id: s.id, date, status: patterns[s.id][i % 12] })
    }
  }

  const timetable = [
    { id: 't1', subject_id: 's1', day: 0, start_time: '09:00', end_time: '10:00', room: 'Lab 3', teacher: 'Dr. R. Mehta' },
    { id: 't2', subject_id: 's5', day: 0, start_time: '11:00', end_time: '12:00', room: 'Room 301', teacher: 'Dr. P. Joshi' },
    { id: 't3', subject_id: 's2', day: 1, start_time: '09:00', end_time: '10:00', room: 'Room 204', teacher: 'Prof. A. Kapoor' },
    { id: 't4', subject_id: 's3', day: 1, start_time: '10:15', end_time: '11:15', room: 'Room 108', teacher: 'Dr. S. Nair' },
    { id: 't5', subject_id: 's4', day: 2, start_time: '09:00', end_time: '10:00', room: 'Lab 1', teacher: 'Prof. V. Sharma' },
    { id: 't6', subject_id: 's1', day: 3, start_time: '09:00', end_time: '10:00', room: 'Lab 3', teacher: 'Dr. R. Mehta' },
    { id: 't7', subject_id: 's2', day: 3, start_time: '14:00', end_time: '15:00', room: 'Room 204', teacher: 'Prof. A. Kapoor' },
    { id: 't8', subject_id: 's5', day: 4, start_time: '10:15', end_time: '11:15', room: 'Room 301', teacher: 'Dr. P. Joshi' },
    { id: 't9', subject_id: 's3', day: 4, start_time: '11:30', end_time: '12:30', room: 'Room 108', teacher: 'Dr. S. Nair' },
  ]

  return { subjects, entries, timetable }
}
