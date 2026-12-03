import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncState<T> {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => void
}

interface InternalState<T> {
  key: string
  data: T | null
  error: string | null
}

export function useAsync<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [version, setVersion] = useState(0)
  const key = `${version}:${JSON.stringify(deps)}`
  const [state, setState] = useState<InternalState<T>>({ key: '', data: null, error: null })
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  }, [load])

  const reload = useCallback(() => setVersion((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    const requestKey = key

    loadRef
      .current()
      .then((data) => {
        if (!cancelled) {
          setState({ key: requestKey, data, error: null })
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setState({
            key: requestKey,
            data: null,
            error: reason instanceof Error ? reason.message : String(reason),
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [key])

  return {
    data: state.key === key ? state.data : null,
    error: state.key === key ? state.error : null,
    loading: state.key !== key,
    reload,
  }
}
