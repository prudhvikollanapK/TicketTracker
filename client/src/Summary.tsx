import { CircleCheck, Clock3, Inbox, Ticket as TicketIcon } from 'lucide-react'
import { priorities, priorityLabels, type TicketSummary } from './tickets'
import type { Resource } from './useResource'

const numberFormatter = new Intl.NumberFormat()

function totalTickets(summary: TicketSummary) {
  return summary.by_status.open + summary.by_status.in_progress + summary.by_status.closed
}

export function StatusSummary({ summary }: { summary: Resource<TicketSummary> }) {
  const data = summary.status === 'success' ? summary.data : undefined
  const metrics = [
    { label: 'Total tickets', value: data && totalTickets(data), icon: TicketIcon, tone: 'total' },
    { label: 'Open', value: data?.by_status.open, icon: Inbox, tone: 'open' },
    { label: 'In progress', value: data?.by_status.in_progress, icon: Clock3, tone: 'in_progress' },
    { label: 'Closed', value: data?.by_status.closed, icon: CircleCheck, tone: 'closed' },
  ]

  return (
    <section className="status-summary" aria-label="Ticket totals by status" aria-busy={summary.status === 'loading'}>
      {metrics.map(({ label, value, icon: Icon, tone }) => (
        <article className="metric" key={tone}>
          <span className="metric-icon" data-tone={tone}><Icon size={20} aria-hidden="true" /></span>
          <div>
            <p className="metric-label">{label}</p>
            <p className="metric-value">{value === undefined ? '—' : numberFormatter.format(value)}</p>
          </div>
        </article>
      ))}
    </section>
  )
}

export function PrioritySummary({ summary, onRetry }: { summary: Resource<TicketSummary>; onRetry: () => void }) {
  return (
    <section className="panel priority-panel" aria-labelledby="priority-heading" aria-busy={summary.status === 'loading'}>
      <h2 id="priority-heading">Priority breakdown</h2>
      {summary.status === 'loading' && <p className="muted" role="status">Loading summary…</p>}
      {summary.status === 'error' && (
        <div className="summary-error">
          <p role="alert">{summary.message}</p>
          <button className="button button-secondary" type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      {summary.status === 'success' && (
        <ul className="priority-chart">
          {priorities.map((priority) => {
            const count = summary.data.by_priority[priority]
            const total = totalTickets(summary.data)
            return (
              <li key={priority}>
                <div className="priority-line">
                  <span>{priorityLabels[priority]}</span>
                  <strong>{numberFormatter.format(count)}</strong>
                </div>
                <div className="priority-track" aria-hidden="true">
                  <div className="priority-fill" data-priority={priority} style={{ width: `${total ? count / total * 100 : 0}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
