import { AppShell, Burger, Button, Group, NavLink, Title } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconLayoutDashboard, IconLogout } from '@tabler/icons-react'
import { NavLink as RouterNavLink, Outlet, useNavigate } from 'react-router'
import { logoutRequest } from '../../features/auth/api'
import { useAuthStore } from '../../features/auth/store'

export function AppLayout() {
  const [opened, { toggle }] = useDisclosure()
  const navigate = useNavigate()
  const clear = useAuthStore((state) => state.clear)

  const handleLogout = async () => {
    const { accessToken, refreshToken } = useAuthStore.getState()
    if (accessToken && refreshToken) {
      // Отзываем refresh-токен на бэке (blacklist); если сеть недоступна —
      // всё равно разлогиниваем локально, токен просто протухнет сам.
      await logoutRequest(accessToken, refreshToken).catch(() => undefined)
    }
    clear()
    navigate('/login', { replace: true })
  }

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Title order={4}>Innos</Title>
          </Group>
          <Button
            variant="subtle"
            size="xs"
            leftSection={<IconLogout size={16} />}
            onClick={handleLogout}
          >
            Выйти
          </Button>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <NavLink
          component={RouterNavLink}
          to="/"
          label="Дашборд"
          leftSection={<IconLayoutDashboard size={18} />}
        />
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
