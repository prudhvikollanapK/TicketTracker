import { pageSize, type CreateTicket, type Ticket, type TicketPage, type TicketQuery, type TicketStatus, type TicketSummary } from './tickets'

interface ProblemDetails {
  title?: string
  detail?: string
  errors?: Record<string, string[]>
}

const ticketsUrl = '/api/tickets'

async function send(path: string, options?: RequestInit) {
  const response = await fetch(`${ticketsUrl}${path}`, options).catch((error: unknown) => {
    if (options?.signal?.aborted) throw error
    throw new Error('Could not reach the ticket API. Check your connection and try again.')
  })

  if (response.ok) return response

  if (response.status >= 500) {
    throw new Error('The ticket service is unavailable. Try again in a moment.')
  }

  const problem = response.headers.get('content-type')?.includes('json')
    ? await response.json().catch(() => null) as ProblemDetails | null
    : null
  const validationMessage = Object.values(problem?.errors ?? {})[0]?.[0]

  throw new Error(validationMessage ?? problem?.detail ?? problem?.title ?? `Request failed (${response.status}).`)
}

async function readJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await send(path, options)
  return response.json() as Promise<T>
}

export function listTickets(query: TicketQuery, signal: AbortSignal) {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(pageSize) })
  if (query.status) params.set('status', query.status)
  if (query.search) params.set('search', query.search)
  return readJson<TicketPage>(`?${params}`, { signal })
}

export function getSummary(signal: AbortSignal) {
  return readJson<TicketSummary>('/summary', { signal })
}

export function createTicket(ticket: CreateTicket) {
  return readJson<Ticket>('', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ticket),
  })
}

export async function updateTicketStatus(id: number, status: TicketStatus) {
  await send(`/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  })
}

export async function deleteTicket(id: number) {
  await send(`/${id}`, { method: 'DELETE' })
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.'
}
