import { useEffect, useState } from 'react'
import { errorMessage } from './api'

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; message: string }

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, refreshKey: number) {
  const [resource, setResource] = useState<Resource<T>>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    setResource({ status: 'loading' })

    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResource({ status: 'success', data })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResource({ status: 'error', message: errorMessage(error) })
      },
    )

    return () => controller.abort()
  }, [load, refreshKey])

  return resource
}
