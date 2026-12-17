import { useEffect, useState } from 'react'
import type { Api, AppState } from '../../shared/types'

declare global {
  interface Window {
    astronomic: Api
  }
}

export const api = window.astronomic

export function useAppState(): AppState | null {
  const [state, setState] = useState<AppState | null>(null)
  useEffect(() => {
    const stop = api.onState(setState)
    // A pushed state is always newer than the one asked for here.
    void api.getState().then((initial) => setState((current) => current ?? initial))
    return stop
  }, [])
  return state
}
