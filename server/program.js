const day = 86_400_000
export const programWeeks = 4
export function indiaMidnight(date) {
  return Date.parse(date + 'T00:00:00+05:30')
}
export function programSchedule(startDate, now = Date.now()) {
  const start = indiaMidnight(startDate)
  if (!Number.isFinite(start)) return null
  const at = time => new Date(time).toISOString()
  return {
    startDate,
    started: now >= start,
    endsAt: at(start + programWeeks * 7 * day),
    weeks: Array.from({ length: programWeeks }, (_, index) => {
      const opens = start + index * 7 * day
      const reportOpens = opens + 6 * day
      return { week: index + 1, opensAt: at(opens), reportOpensAt: at(reportOpens), unlocked: now >= opens, reportsOpen: now >= reportOpens }
    })
  }
}
