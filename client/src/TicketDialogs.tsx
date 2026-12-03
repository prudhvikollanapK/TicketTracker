import { ChevronDown, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { createTicket, deleteTicket, errorMessage } from './api'
import { formatTicketDate, maxTitleLength, priorities, priorityLabels, statuses, statusLabels, type CreateTicket, type Ticket, type TicketPriority, type TicketStatus } from './tickets'

interface DialogProps {
  title: string
  busy?: boolean
  initialFocus?: RefObject<HTMLElement | null>
  onClose: () => void
  children: ReactNode
}

function Dialog({ title, busy = false, initialFocus, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previousFocus = document.activeElement
    dialog.showModal()
    initialFocus?.current?.focus()
    return () => {
      dialog.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [initialFocus])

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault()
      if (!busy) onClose()
    }}>
      <header className="dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  )
}

export function CreateTicketDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [draft, setDraft] = useState<CreateTicket>({ title: '', description: '', status: 'open', priority: 'medium' })
  const [titleError, setTitleError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const titleInput = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const title = draft.title.trim()
    const validation = title.length === 0 ? 'Enter a ticket title.'
      : draft.title.length > maxTitleLength ? `Use ${maxTitleLength} characters or fewer.` : ''
    setTitleError(validation)
    setError('')
    if (validation) {
      titleInput.current?.focus()
      return
    }

    setBusy(true)
    try {
      await createTicket({ ...draft, title })
      onCreated()
    } catch (error: unknown) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title="New ticket" onClose={onClose} busy={busy} initialFocus={titleInput}>
      <form className="dialog-form" onSubmit={submit} noValidate>
        <div className="field">
          <div className="field-heading">
            <label htmlFor="ticket-title">Title</label>
            <span id="title-length" className="muted">{draft.title.length}/{maxTitleLength}</span>
          </div>
          <input id="ticket-title" className="field-control" ref={titleInput} value={draft.title} required
            disabled={busy} maxLength={maxTitleLength} aria-invalid={Boolean(titleError)}
            aria-describedby={titleError ? 'title-error title-length' : 'title-length'}
            onChange={(event) => {
              setDraft({ ...draft, title: event.currentTarget.value })
              setTitleError('')
            }} />
          {titleError && <p id="title-error" className="field-error" role="alert">{titleError}</p>}
        </div>
        <div className="field">
          <label htmlFor="ticket-description">Description <span className="optional">(optional)</span></label>
          <textarea className="field-control" id="ticket-description" rows={4} value={draft.description} disabled={busy}
            onChange={(event) => setDraft({ ...draft, description: event.currentTarget.value })} />
        </div>
        <div className="field-pair">
          <div className="field">
            <label htmlFor="ticket-status">Status</label>
            <div className="select-wrap">
              <select id="ticket-status" className="field-control" value={draft.status} disabled={busy}
                onChange={(event) => setDraft({ ...draft, status: event.currentTarget.value as TicketStatus })}>
                {statuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="ticket-priority">Priority</label>
            <div className="select-wrap">
              <select id="ticket-priority" className="field-control" value={draft.priority} disabled={busy}
                onChange={(event) => setDraft({ ...draft, priority: event.currentTarget.value as TicketPriority })}>
                {priorities.map((value) => <option key={value} value={value}>{priorityLabels[value]}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </div>
          </div>
        </div>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <footer className="dialog-actions">
          <button type="button" className="button button-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Creating…' : 'Create ticket'}</button>
        </footer>
      </form>
    </Dialog>
  )
}

export function DeleteTicketDialog({ ticket, onClose, onDeleted }: { ticket: Ticket; onClose: () => void; onDeleted: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const cancelButton = useRef<HTMLButtonElement>(null)

  async function remove() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await deleteTicket(ticket.id)
      onDeleted()
    } catch (error: unknown) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title="Delete ticket?" onClose={onClose} busy={busy} initialFocus={cancelButton}>
      <div className="dialog-body">
        <p className="delete-copy"><strong>{ticket.title}</strong> will be permanently deleted.</p>
        {error && <p className="inline-error" role="alert">{error}</p>}
      </div>
      <footer className="dialog-actions">
        <button type="button" className="button button-secondary" ref={cancelButton} disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="button button-danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Deleting…' : 'Delete ticket'}</button>
      </footer>
    </Dialog>
  )
}

export function TicketDetailsDialog({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  return (
    <Dialog title={`Ticket #${ticket.id}`} onClose={onClose}>
      <div className="dialog-body ticket-details">
        <h3>{ticket.title}</h3>
        <p className="ticket-description">{ticket.description || 'No description provided.'}</p>
        <dl className="detail-grid">
          <div><dt>Status</dt><dd>{statusLabels[ticket.status]}</dd></div>
          <div><dt>Priority</dt><dd>{priorityLabels[ticket.priority]}</dd></div>
          <div><dt>Created</dt><dd><time dateTime={ticket.created_at}>{formatTicketDate(ticket.created_at)}</time></dd></div>
          <div><dt>Updated</dt><dd><time dateTime={ticket.updated_at}>{formatTicketDate(ticket.updated_at)}</time></dd></div>
        </dl>
      </div>
    </Dialog>
  )
}
