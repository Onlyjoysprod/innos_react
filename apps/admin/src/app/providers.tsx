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
      // 401/403 уже вызывают отдельный редирект при потере сессии (onAuthFailure в
      // api-config.ts, страховка AppLayout через /users/me) — обычный тост прямо
      // перед этим редиректом был бы просто шумом.
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return
      notifications.show({
        id: 'query-error', // стабильный id схлопывает одновременно падающие запросы в один тост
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
