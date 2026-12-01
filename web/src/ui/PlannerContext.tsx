import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { systemTimeZone } from '../domain'
import type { PlannerData } from '../data/plannerData'
import type { PlannerRepository } from '../data/repository'

const RepositoryContext = createContext<PlannerRepository | null>(null)

export function PlannerProvider({ repository, children }: { repository: PlannerRepository; children: ReactNode }) {
  return <RepositoryContext.Provider value={repository}>{children}</RepositoryContext.Provider>
}

export function useRepository(): PlannerRepository {
  const repository = useContext(RepositoryContext)
  if (!repository) throw new Error('PlannerProvider is missing')
  return repository
}

export function usePlannerData(): PlannerData {
  const repository = useRepository()
  return useSyncExternalStore(repository.subscribe, repository.getSnapshot)
}

export const timeZone = systemTimeZone()

/** Current time, refreshed often enough for minute counters and when the app comes back to front. */
export function useNow(intervalMs = 10_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervalMs])
  return now
}
