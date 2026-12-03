export const statuses = ['open', 'in_progress', 'closed'] as const
export const priorities = ['low', 'medium', 'high'] as const

export type TicketStatus = (typeof statuses)[number]
export type TicketPriority = (typeof priorities)[number]

export const statusLabels: Record<TicketStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  closed: 'Closed',
}

export const priorityLabels: Record<TicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

export interface CreateTicket {
  title: string
  description: string
  status: TicketStatus
  priority: TicketPriority
}

export interface Ticket extends CreateTicket {
  id: number
  created_at: string
  updated_at: string
}

export interface TicketPage {
  items: Ticket[]
  page: number
  page_size: number
  total_count: number
}

export interface TicketSummary {
  by_status: Record<TicketStatus, number>
  by_priority: Record<TicketPriority, number>
}

export interface TicketQuery {
  status: TicketStatus | ''
  search: string
  page: number
}

export const pageSize = 8
export const maxTitleLength = 120

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function formatTicketDate(value: string) {
  return dateFormatter.format(new Date(value))
}
