import { Center, Loader } from '@mantine/core'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from './store'

export function RequireAuth() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping)
  const location = useLocation()

  // The boot-time silent refresh (app/api-config.ts) hasn't resolved yet —
  // isAuthenticated is unreliable (always starts false) until it does, so
  // wait rather than bounce straight to /login on every page reload.
  if (isBootstrapping) {
    return (
      <Center h="100vh">
        <Loader />
      </Center>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
