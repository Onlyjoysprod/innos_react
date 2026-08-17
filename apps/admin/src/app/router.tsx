import { createBrowserRouter } from 'react-router'
import { RequireAuth } from '../features/auth/RequireAuth'
import { BookingsListPage } from '../pages/bookings/BookingsListPage'
import { ConfirmEmailPage } from '../pages/ConfirmEmailPage'
import { DashboardPage } from '../pages/DashboardPage'
import { EmailTemplatesListPage } from '../pages/email-templates/EmailTemplatesListPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { HelpArticlePage } from '../pages/help/HelpArticlePage'
import { HelpCenterPage } from '../pages/help/HelpCenterPage'
import { LandingPage } from '../pages/LandingPage'
import { NotificationsListPage } from '../pages/NotificationsListPage'
import { GuestsListPage } from '../pages/guests/GuestsListPage'
import { HotelDetailPage } from '../pages/hotels/HotelDetailPage'
import { HotelsListPage } from '../pages/hotels/HotelsListPage'
import { PersonalDataConsentPage } from '../pages/legal/PersonalDataConsentPage'
import { PrivacyPolicyPage } from '../pages/legal/PrivacyPolicyPage'
import { LoginPage } from '../pages/LoginPage'
import { PaymentsListPage } from '../pages/payments/PaymentsListPage'
import { ProfilePage } from '../pages/ProfilePage'
import { RegisterPage } from '../pages/RegisterPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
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
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/confirm-email/:token',
    element: <ConfirmEmailPage />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/reset-password/:uidb64/:token',
    element: <ResetPasswordPage />,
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
          { path: 'help', element: <HelpCenterPage /> },
          { path: 'help/:slug', element: <HelpArticlePage /> },
          { path: 'notifications', element: <NotificationsListPage /> },
          { path: 'payments', element: <PaymentsListPage /> },
          { path: 'staff', element: <StaffListPage /> },
          { path: 'email-templates', element: <EmailTemplatesListPage /> },
          { path: 'tariffs', element: <TariffsPage /> },
          { path: 'widgets', element: <WidgetsListPage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
])
