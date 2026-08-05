import { createBrowserRouter } from 'react-router'
import { RequireAuth } from '../features/auth/RequireAuth'
import { BookingsListPage } from '../pages/bookings/BookingsListPage'
import { DashboardPage } from '../pages/DashboardPage'
import { GuestsListPage } from '../pages/guests/GuestsListPage'
import { HotelDetailPage } from '../pages/hotels/HotelDetailPage'
import { HotelsListPage } from '../pages/hotels/HotelsListPage'
import { LoginPage } from '../pages/LoginPage'
import { PaymentsListPage } from '../pages/payments/PaymentsListPage'
import { ProfilePage } from '../pages/ProfilePage'
import { RatePlanCalendarPage } from '../pages/rate-plans/RatePlanCalendarPage'
import { RatePlansListPage } from '../pages/rate-plans/RatePlansListPage'
import { ServicesListPage } from '../pages/services/ServicesListPage'
import { StaffListPage } from '../pages/staff/StaffListPage'
import { UnitsListPage } from '../pages/units/UnitsListPage'
import { WidgetsListPage } from '../pages/widgets/WidgetsListPage'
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
          { path: 'dashboard/chessboard', element: <DashboardPage /> },
          { path: 'hotels', element: <HotelsListPage /> },
          { path: 'hotels/:hotelId', element: <HotelDetailPage /> },
          { path: 'units', element: <UnitsListPage /> },
          { path: 'services', element: <ServicesListPage /> },
          { path: 'rate-plans', element: <RatePlansListPage /> },
          { path: 'rate-plans/:ratePlanId/calendar', element: <RatePlanCalendarPage /> },
          { path: 'bookings', element: <BookingsListPage /> },
          { path: 'guests', element: <GuestsListPage /> },
          { path: 'payments', element: <PaymentsListPage /> },
          { path: 'staff', element: <StaffListPage /> },
          { path: 'widgets', element: <WidgetsListPage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
])
