import { MantineProvider } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import { ModalsProvider } from '@mantine/modals'
import { Notifications, notifications } from '../shared/notifications/notify'
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '@innos/api'
import 'dayjs/locale/ru'
import { RouterProvider } from 'react-router'
import { extractErrorMessage } from '../shared/api/error'
import { router } from './router'
import { theme } from './theme'

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      // 401/403 already trigger a dedicated session-loss redirect (onAuthFailure in
      // api-config.ts, AppLayout's /users/me safety net) — a generic toast right
      // before that redirect would just be noise.
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return
      notifications.show({
        id: 'query-error', // stable id collapses simultaneously-failing queries into one toast
        color: 'red',
        message: extractErrorMessage(error),
      })
    },
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export function AppProviders() {
  return (
    <MantineProvider theme={theme} defaultColorScheme="light">
      <DatesProvider settings={{ locale: 'ru' }}>
        <Notifications position="top-right" />
        <ModalsProvider>
          <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
          </QueryClientProvider>
        </ModalsProvider>
      </DatesProvider>
    </MantineProvider>
  )
}
