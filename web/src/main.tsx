import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { PlannerRepository } from './data/repository'
import { IndexedDbStorage, requestPersistentStorage } from './data/storage'
import { PlannerStore } from './data/store'
import { App } from './ui/App'
import { PlannerProvider } from './ui/PlannerContext'
import './ui/styles.css'

async function start() {
  const repository = new PlannerRepository(new PlannerStore(new IndexedDbStorage()))
  await repository.load()
  repository.rollOverTo(repository.today())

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
