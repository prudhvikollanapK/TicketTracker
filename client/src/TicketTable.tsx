import { ChevronDown, Trash2 } from 'lucide-react'
import { formatTicketDate, priorityLabels, statuses, statusLabels, type Ticket, type TicketStatus } from './tickets'

export interface StatusChange {
  id: number
  status: TicketStatus
}

interface TicketTableProps {
  rows: Ticket[]
  pending: StatusChange | null
  onView: (ticket: Ticket) => void
  onDelete: (ticket: Ticket) => void
  onStatusChange: (change: StatusChange) => void
}

export function TicketTable({ rows, pending, onView, onDelete, onStatusChange }: TicketTableProps) {
  return (
    <table className="ticket-table" role="table" aria-label="Tickets">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">Ticket</th>
          <th role="columnheader" scope="col">Status</th>
          <th role="columnheader" scope="col">Priority</th>
          <th role="columnheader" scope="col">Created</th>
          <th role="columnheader" scope="col"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((ticket) => {
          const status = pending?.id === ticket.id ? pending.status : ticket.status
          return (
            <tr role="row" key={ticket.id}>
              <td role="cell" className="ticket-cell">
                <button className="ticket-title" type="button" disabled={pending !== null} onClick={() => onView(ticket)}>{ticket.title}</button>
                <span className="ticket-id">#{ticket.id}</span>
              </td>
              <td role="cell" className="status-cell">
                <span className="mobile-label" aria-hidden="true">Status</span>
                <span className="status-select" data-status={status}>
                  <span className="status-dot" aria-hidden="true" />
                  <select
                    aria-label={`Status for ${ticket.title}`}
                    value={status}
                    disabled={pending !== null}
                    onChange={(event) => onStatusChange({ id: ticket.id, status: event.currentTarget.value as TicketStatus })}
                  >
                    {statuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
                  </select>
                  <ChevronDown size={13} aria-hidden="true" />
                </span>
              </td>
              <td role="cell" className="priority-cell">
                <span className="mobile-label" aria-hidden="true">Priority</span>
                <span className="priority-label" data-priority={ticket.priority}>{priorityLabels[ticket.priority]}</span>
              </td>
              <td role="cell" className="date-cell">
                <span className="mobile-label" aria-hidden="true">Created</span>
                <time dateTime={ticket.created_at}>{formatTicketDate(ticket.created_at)}</time>
              </td>
              <td role="cell" className="actions-cell">
                <button className="icon-button delete-button" type="button" aria-label={`Delete ${ticket.title}`} disabled={pending !== null} onClick={() => onDelete(ticket)}>
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
