import { Center, Loader } from '@mantine/core'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from './store'

export function RequireAuth() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping)
  const location = useLocation()

  // Тихий refresh при загрузке приложения (app/api-config.ts) ещё не
  // разрешился — isAuthenticated ненадёжен (всегда стартует с false), пока он
  // не завершится, поэтому лучше подождать, чем сразу кидать на /login при
  // каждой перезагрузке страницы.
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
