import { createBrowserRouter } from 'react-router'
import { RequireAuth } from '../features/auth/RequireAuth'
import { DashboardPage } from '../pages/DashboardPage'
import { HotelDetailPage } from '../pages/hotels/HotelDetailPage'
import { HotelsListPage } from '../pages/hotels/HotelsListPage'
import { LoginPage } from '../pages/LoginPage'
import { ProfilePage } from '../pages/ProfilePage'
import { UnitsListPage } from '../pages/units/UnitsListPage'
import { AppLayout } from '../shared/layout/AppLayout'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'hotels', element: <HotelsListPage /> },
          { path: 'hotels/:hotelId', element: <HotelDetailPage /> },
          { path: 'units', element: <UnitsListPage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
])
