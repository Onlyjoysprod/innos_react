import { configureHttpClient } from '@innos/api'

// Baked in at build time via Dockerfile.frontend's VITE_API_BASE_URL build
// arg for a real deploy — this embed script runs on arbitrary third-party
// host pages, so (unlike apps/admin) it can NEVER assume "same hostname as
// the page it's running on" means anything about where the backend lives.
// The `${hostname}:8000` fallback only makes sense for local dev, where this
// script and the Django backend really are served from the same machine.
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? `${window.location.protocol}//${window.location.hostname}:8000`

configureHttpClient({ baseUrl: API_BASE_URL })
