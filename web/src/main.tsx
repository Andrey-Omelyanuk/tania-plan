import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { PlannerRepository } from './data/repository'
import { serialize } from './data/serialization'
import { systemTimeZone } from './domain'
import { IndexedDbStorage, requestPersistentStorage } from './data/storage'
import { PlannerStore } from './data/store'
import { App } from './ui/App'
import { PlannerProvider } from './ui/PlannerContext'
import './ui/styles.css'

async function start() {
  const repository = new PlannerRepository(new PlannerStore(new IndexedDbStorage()))
  await repository.load()
  // Dev server only (the production build drops this branch): /?seed replaces the data with a
  // sample built around the current moment, so it looks the same at any time of day.
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('seed')) {
    const { buildSeedData } = await import('./dev/seed')
    repository.importText(serialize(buildSeedData({ nowMillis: Date.now(), timeZone: systemTimeZone() })))
    // A reload must not wipe what was changed after seeding.
    history.replaceState(null, '', location.pathname + location.hash)
  }
  repository.rollOverTo(repository.today())
  repository.generateSchedules(repository.today())

  createRoot(document.getElementById('root')!).render(
    <PlannerProvider repository={repository}>
      <App />
    </PlannerProvider>,
  )

  void requestPersistentStorage()
  // The service worker caches the app for offline use; a new version activates on the next launch.
  if ('serviceWorker' in navigator) registerSW({ immediate: true })
}

void start()
