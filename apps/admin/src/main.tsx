import '@mantine/core/styles.css'
import '@mantine/dates/styles.css'
import '@mantine/notifications/styles.css'
import '@innos/widget-ui/widget.css'
import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/api-config'
import './app/i18n'
import { AppProviders } from './app/providers'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders />
  </StrictMode>,
)
