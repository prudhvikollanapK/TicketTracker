import { ChevronDown, CircleAlert, CircleCheck, Inbox, Plus, Search, SearchX, Ticket as TicketIcon, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { errorMessage, getSummary, listTickets, updateTicketStatus } from './api'
import { PrioritySummary, StatusSummary } from './Summary'
import { CreateTicketDialog, DeleteTicketDialog, TicketDetailsDialog } from './TicketDialogs'
import { TicketTable, type StatusChange } from './TicketTable'
import { statuses, statusLabels, type Ticket, type TicketQuery } from './tickets'
import { useResource } from './useResource'

type TicketDialog = { kind: 'create' } | { kind: 'view' | 'delete'; ticket: Ticket }

export function App() {
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState<TicketQuery>({ search: '', status: '', page: 1 })
  const [refreshKey, setRefreshKey] = useState(0)
  const [dialog, setDialog] = useState<TicketDialog | null>(null)
  const [pending, setPending] = useState<StatusChange | null>(null)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const search = searchInput.trim()
      setQuery((current) => current.search === search ? current : { ...current, search, page: 1 })
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [searchInput])

  const fetchTickets = useCallback((signal: AbortSignal) => listTickets(query, signal), [query])
  const tickets = useResource(fetchTickets, refreshKey)
  const summary = useResource(getSummary, refreshKey)
  const page = tickets.status === 'success' ? tickets.data : null
  const lastPage = page ? Math.max(1, Math.ceil(page.total_count / page.page_size)) : 1
  const firstItem = page ? (page.page - 1) * page.page_size + 1 : 0
  const lastItem = page ? firstItem + page.items.length - 1 : 0
  const filtersActive = Boolean(query.status || searchInput.trim())

  useEffect(() => {
    if (page && page.page === query.page && query.page > lastPage) {
      setQuery((current) => ({ ...current, page: lastPage }))
    }
  }, [page, query.page, lastPage])

  function refresh() {
    setRefreshKey((key) => key + 1)
  }

  function clearSearch() {
    setSearchInput('')
    setQuery((current) => ({ ...current, search: '', page: 1 }))
  }

  function clearFilters() {
    setSearchInput('')
    setQuery({ search: '', status: '', page: 1 })
  }

  function changePage(nextPage: number) {
    setQuery((current) => ({ ...current, page: nextPage }))
  }

  function finishChange(message: string) {
    setNotice(message)
    setActionError('')
    refresh()
  }

  async function changeStatus(change: StatusChange) {
    if (pending) return
    setPending(change)
    setActionError('')
    setNotice('')
    try {
      await updateTicketStatus(change.id, change.status)
      finishChange('Ticket status updated.')
    } catch (error: unknown) {
      setActionError(`Could not update the status. ${errorMessage(error)}`)
    } finally {
      setPending(null)
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand-mark"><TicketIcon size={22} aria-hidden="true" /></span>
          <span className="brand-name">Support Tracker</span>
        </div>
      </header>

      <main className="workspace">
        <div className="page-heading">
          <h1>Ticket queue</h1>
          <button className="button button-primary new-ticket-button" type="button" disabled={pending !== null} onClick={() => setDialog({ kind: 'create' })}>
            <Plus size={19} aria-hidden="true" /> New ticket
          </button>
        </div>

        <StatusSummary summary={summary} />

        {notice && (
          <div className="notice">
            <p role="status"><CircleCheck size={17} aria-hidden="true" /> {notice}</p>
            <button className="icon-button" type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><X size={16} aria-hidden="true" /></button>
          </div>
        )}

        <div className="workspace-grid">
          <section className="panel queue-panel" aria-labelledby="queue-heading">
            <div className="queue-header">
              <h2 id="queue-heading">Tickets</h2>
              <div className="queue-controls">
                <div className="search-control">
                  <Search size={17} aria-hidden="true" />
                  <input type="search" aria-label="Search ticket titles" placeholder="Search ticket titles" value={searchInput}
                    onChange={(event) => setSearchInput(event.currentTarget.value)} />
                  {searchInput && <button className="icon-button search-clear" type="button" aria-label="Clear search" onClick={clearSearch}><X size={15} aria-hidden="true" /></button>}
                </div>
                <div className="select-wrap filter-control">
                  <select aria-label="Filter by status" value={query.status}
                    onChange={(event) => {
                      const status = event.currentTarget.value as TicketQuery['status']
                      setQuery((current) => ({ ...current, status, page: 1 }))
                    }}>
                    <option value="">All statuses</option>
                    {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
                  </select>
                  <ChevronDown size={16} aria-hidden="true" />
                </div>
              </div>
            </div>

            {actionError && <p className="inline-error queue-error" role="alert"><CircleAlert size={17} aria-hidden="true" />{actionError}</p>}

            <div className="queue-content" aria-busy={tickets.status === 'loading'}>
              {tickets.status === 'loading' && (
                <div className="queue-state">
                  <span className="spinner" aria-hidden="true" />
                  <p role="status">Loading tickets…</p>
                </div>
              )}

              {tickets.status === 'error' && (
                <div className="queue-state">
                  <span className="state-icon error-icon"><CircleAlert size={24} aria-hidden="true" /></span>
                  <h3>Couldn’t load tickets</h3>
                  <p role="alert">{tickets.message}</p>
                  <button className="button button-secondary" type="button" onClick={refresh}>Try again</button>
                </div>
              )}

              {page && page.page === query.page && query.page <= lastPage && (page.items.length > 0 ? (
                <>
                  <TicketTable rows={page.items} pending={pending}
                    onView={(ticket) => setDialog({ kind: 'view', ticket })}
                    onDelete={(ticket) => setDialog({ kind: 'delete', ticket })}
                    onStatusChange={(change) => void changeStatus(change)} />
                  <footer className="pagination">
                    <p>Showing {firstItem === lastItem ? firstItem : `${firstItem}–${lastItem}`} of {page.total_count}</p>
                    <nav aria-label="Ticket pages">
                      <button className="button button-secondary" type="button" disabled={page.page <= 1} onClick={() => changePage(page.page - 1)}>Previous</button>
                      <button className="button button-secondary" type="button" disabled={page.page >= lastPage} onClick={() => changePage(page.page + 1)}>Next</button>
                    </nav>
                  </footer>
                </>
              ) : (
                <div className="queue-state">
                  <span className="state-icon">{filtersActive ? <SearchX size={24} aria-hidden="true" /> : <Inbox size={24} aria-hidden="true" />}</span>
                  <h3>{filtersActive ? 'No matching tickets' : 'No tickets yet'}</h3>
                  <p>{filtersActive ? 'Try a different title or status.' : 'Create your first ticket to get started.'}</p>
                  {filtersActive && <button className="button button-secondary" type="button" onClick={clearFilters}>Clear filters</button>}
                </div>
              ))}
            </div>
          </section>

          <PrioritySummary summary={summary} onRetry={refresh} />
        </div>
      </main>

      {dialog?.kind === 'create' && <CreateTicketDialog onClose={() => setDialog(null)} onCreated={() => {
        setDialog(null)
        changePage(1)
        finishChange('Ticket created.')
      }} />}
      {dialog?.kind === 'delete' && <DeleteTicketDialog ticket={dialog.ticket} onClose={() => setDialog(null)} onDeleted={() => {
        setDialog(null)
        finishChange('Ticket deleted.')
      }} />}
      {dialog?.kind === 'view' && <TicketDetailsDialog ticket={dialog.ticket} onClose={() => setDialog(null)} />}
    </>
  )
}
