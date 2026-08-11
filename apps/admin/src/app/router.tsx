import { createBrowserRouter, Navigate } from 'react-router'
import { RequireAuth } from '../features/auth/RequireAuth'
import { BookingsListPage } from '../pages/bookings/BookingsListPage'
import { DashboardPage } from '../pages/DashboardPage'
import { GuestsListPage } from '../pages/guests/GuestsListPage'
import { HotelDetailPage } from '../pages/hotels/HotelDetailPage'
import { HotelsListPage } from '../pages/hotels/HotelsListPage'
import { PersonalDataConsentPage } from '../pages/legal/PersonalDataConsentPage'
import { PrivacyPolicyPage } from '../pages/legal/PrivacyPolicyPage'
import { LoginPage } from '../pages/LoginPage'
import { PaymentsListPage } from '../pages/payments/PaymentsListPage'
import { ProfilePage } from '../pages/ProfilePage'
import { RatePlanCalendarPage } from '../pages/rate-plans/RatePlanCalendarPage'
import { RatePlansListPage } from '../pages/rate-plans/RatePlansListPage'
import { ServicesListPage } from '../pages/services/ServicesListPage'
import { StaffListPage } from '../pages/staff/StaffListPage'
import { TariffsPage } from '../pages/tariffs/TariffsPage'
import { UnitsListPage } from '../pages/units/UnitsListPage'
import { WidgetsListPage } from '../pages/widgets/WidgetsListPage'
import { AppLayout } from '../shared/layout/AppLayout'

export const router = createBrowserRouter([
  {
    // Temporary stand-in until a real public landing page exists — the
    // index route used to be the dashboard, so a bare "/" would otherwise
    // 404 for anyone with an old bookmark/link.
    path: '/',
    element: <Navigate to="/admin" replace />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/privacy-policy',
    element: <PrivacyPolicyPage />,
  },
  {
    path: '/personal-data-consent',
    element: <PersonalDataConsentPage />,
  },
  {
    path: '/admin',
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
          { path: 'tariffs', element: <TariffsPage /> },
          { path: 'widgets', element: <WidgetsListPage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
])
