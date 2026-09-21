import {
  ActionIcon,
  AppShell,
  Avatar,
  Box,
  Burger,
  Group,
  Menu,
  NavLink,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import {
  IconAddressBook,
  IconBuildingSkyscraper,
  IconCalendarEvent,
  IconChevronDown,
  IconCreditCard,
  IconDoor,
  IconLayoutDashboard,
  IconLogout,
  IconMail,
  IconPuzzle,
  IconReportMoney,
  IconTag,
  IconUser,
  IconUsers,
  IconWorld,
} from '@tabler/icons-react'
import { ApiError, useV1DashboardStatsRetrieve, useV1UsersMeRetrieve } from '@innos/api'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink as RouterNavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { setLanguage } from '../../app/i18n'
import { logoutRequest } from '../../features/auth/api'
import { useAuthStore } from '../../features/auth/store'
import { HeaderSubscriptionSummary, SubscriptionSummaryDetails } from '../../features/dashboard/HeaderSubscriptionSummary'
import { HelpButton } from '../../features/help/HelpButton'
import { NotificationCenterButton } from '../../features/notifications/NotificationCenterButton'
import { OwnerSwitcher } from '../../features/superuser/OwnerSwitcher'
import { NotificationHistoryButton } from '../notifications/NotificationHistoryButton'
import { PostRegistrationTariffPrompt } from '../../features/tariffs/PostRegistrationTariffPrompt'
import { useActAsStore } from '../../features/superuser/store'

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure()
  // Та же точка перелома 48em, что и в остальном приложении — ниже неё меню профиля
  // также несёт блок деталей подписки (см. Menu.Dropdown ниже), которому нужно
  // больше места, чем обычным пунктам десктопного меню.
  const isMobile = useMediaQuery('(max-width: 48em)')
  // Тот же паттерн приостановки closeOnClickOutside, что и в собственном Popover
  // HeaderSubscriptionSummary — этот Menu встраивает SubscriptionSummaryDetails
  // на мобильных, который открывает TopUpBalanceModal; без этого клик внутри
  // этой портализированной модалки читается как "снаружи" и закрывает Menu
  // (размонтируя модалку).
  const [profileMenuChildModalOpen, setProfileMenuChildModalOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const clear = useAuthStore((state) => state.clear)
  const { data: user, isError: isUserError, error: userError } = useV1UsersMeRetrieve()
  const { t, i18n } = useTranslation()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(user?.is_superuser) && !actAsUserId
  // Пока `user` ещё загружается, `blockedForSuperuser` возвращает false
  // (Boolean(undefined) === false) — это не "подтверждённо не заблокировано", а просто
  // "пока неизвестно". Если завязать запросы, зависящие от act-as, только на это,
  // они сработают на мгновение раньше для суперпользователя, который ещё не выбрал
  // владельца, получив 400 с "X-Act-As-User header required" до того, как `user`
  // разрешится и затвор захлопнется. Требование, чтобы `user` был сначала загружен,
  // закрывает это окно.
  const queriesEnabled = Boolean(user) && !blockedForSuperuser
  // Загружается один раз здесь (а не внутри HeaderSubscriptionSummary), чтобы те же
  // данные могли также питать блок мобильного меню профиля ниже — ключ запроса
  // в любом случае один и тот же, так что это не дублирующий сетевой запрос.
  const { data: dashboardStats } = useV1DashboardStatsRetrieve(undefined, {
    query: { enabled: queriesEnabled },
  })

  useEffect(() => {
    // Сломанная/истёкшая сессия никогда не должна отрисовывать пустой shell — если
    // основной запрос "кто я" возвращается неавторизованным, принудительно делаем
    // настоящий логаут и редирект, вместо того чтобы оставлять пользователя
    // застрявшим на пустой странице.
    if (isUserError && userError instanceof ApiError && (userError.status === 401 || userError.status === 403)) {
      clear()
      useActAsStore.getState().clear()
      navigate('/login', { replace: true })
    }
  }, [isUserError, userError, clear, navigate])

  const handleLogout = async () => {
    const { accessToken } = useAuthStore.getState()
    if (accessToken) {
      // Отзываем refresh-токен (из httpOnly cookie) на бэке; если сеть
      // недоступна — всё равно разлогиниваем локально, токен просто
      // протухнет сам.
      await logoutRequest(accessToken).catch(() => undefined)
    }
    clear()
    useActAsStore.getState().clear()
    navigate('/login', { replace: true })
  }

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <UnstyledButton component={Link} to="/">
              <Title order={4}>
                inn<Text component="span" fw={700} c="accent.6" inherit>OS</Text>
              </Title>
            </UnstyledButton>
          </Group>

          <Group gap="sm" wrap="nowrap">
            {user?.is_superuser && <OwnerSwitcher />}

            <HeaderSubscriptionSummary stats={dashboardStats} />

            <NotificationCenterButton enabled={queriesEnabled} />

            <NotificationHistoryButton />

            <Menu position="bottom-end" shadow="md" width={160}>
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" size="lg" aria-label={t('nav.language')}>
                  <IconWorld size={18} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  fw={i18n.language === 'ru' ? 700 : 400}
                  onClick={() => setLanguage('ru')}
                >
                  Русский
                </Menu.Item>
                <Menu.Item
                  fw={i18n.language === 'en' ? 700 : 400}
                  onClick={() => setLanguage('en')}
                >
                  English
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>

            <Menu
              position="bottom-end"
              shadow="md"
              width={isMobile ? 300 : 200}
              zIndex={150}
              closeOnClickOutside={!profileMenuChildModalOpen}
            >
              <Menu.Target>
                <UnstyledButton>
                  <Group gap={6} wrap="nowrap">
                    <Avatar radius="xl" size={28} src={user?.avatar_url} color="blue">
                      <IconUser size={16} />
                    </Avatar>
                    <Text size="sm" visibleFrom="xs" truncate maw={140}>
                      {user?.username}
                    </Text>
                    <IconChevronDown size={14} />
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                {dashboardStats && (
                  <>
                    <Box hiddenFrom="sm" px="sm" py={4}>
                      <SubscriptionSummaryDetails
                        stats={dashboardStats}
                        onTopUpModalStateChange={setProfileMenuChildModalOpen}
                      />
                    </Box>
                    <Menu.Divider hiddenFrom="sm" />
                  </>
                )}
                <Menu.Item component={RouterNavLink} to="/admin/profile" leftSection={<IconUser size={16} />}>
                  {t('nav.profile')}
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item color="red" leftSection={<IconLogout size={16} />} onClick={handleLogout}>
                  {t('nav.logout')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <NavLink
          component={RouterNavLink}
          to="/admin"
          end
          active={location.pathname === '/admin' || location.pathname === '/admin/dashboard/chessboard'}
          label={t('nav.dashboard')}
          leftSection={<IconLayoutDashboard size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/hotels"
          active={location.pathname.startsWith('/admin/hotels')}
          label={t('nav.hotels')}
          leftSection={<IconBuildingSkyscraper size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/units"
          active={location.pathname === '/admin/units'}
          label={t('nav.units')}
          leftSection={<IconDoor size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/services"
          active={location.pathname === '/admin/services'}
          label={t('nav.services')}
          leftSection={<IconTag size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/rate-plans"
          active={location.pathname.startsWith('/admin/rate-plans')}
          label={t('nav.ratePlans')}
          leftSection={<IconReportMoney size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/bookings"
          active={location.pathname === '/admin/bookings'}
          label={t('nav.bookings')}
          leftSection={<IconCalendarEvent size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/guests"
          active={location.pathname === '/admin/guests'}
          label={t('nav.guests')}
          leftSection={<IconAddressBook size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/payments"
          active={location.pathname === '/admin/payments'}
          label={t('nav.payments')}
          leftSection={<IconCreditCard size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/staff"
          active={location.pathname === '/admin/staff'}
          label={t('nav.staff')}
          leftSection={<IconUsers size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/widgets"
          active={location.pathname === '/admin/widgets'}
          label={t('nav.widgets')}
          leftSection={<IconPuzzle size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/admin/email-templates"
          active={location.pathname === '/admin/email-templates'}
          label={t('nav.emailTemplates')}
          leftSection={<IconMail size={18} />}
          onClick={close}
        />
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>

      {queriesEnabled && <PostRegistrationTariffPrompt />}
      <HelpButton />
    </AppShell>
  )
}
