import { AppShell, Avatar, Burger, Group, Menu, NavLink, Text, Title, UnstyledButton } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import {
  IconBuildingSkyscraper,
  IconChevronDown,
  IconDoor,
  IconLayoutDashboard,
  IconLogout,
  IconUser,
} from '@tabler/icons-react'
import { useV1UsersMeRetrieve } from '@innos/api'
import { NavLink as RouterNavLink, Outlet, useNavigate } from 'react-router'
import { logoutRequest } from '../../features/auth/api'
import { useAuthStore } from '../../features/auth/store'

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure()
  const navigate = useNavigate()
  const clear = useAuthStore((state) => state.clear)
  const { data: user } = useV1UsersMeRetrieve()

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
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Title order={4}>Innos</Title>
          </Group>

          <Menu position="bottom-end" shadow="md" width={200}>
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
              <Menu.Item component={RouterNavLink} to="/profile" leftSection={<IconUser size={16} />}>
                Профиль
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item color="red" leftSection={<IconLogout size={16} />} onClick={handleLogout}>
                Выйти
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <NavLink
          component={RouterNavLink}
          to="/"
          end
          label="Дашборд"
          leftSection={<IconLayoutDashboard size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/hotels"
          label="Отели"
          leftSection={<IconBuildingSkyscraper size={18} />}
          onClick={close}
        />
        <NavLink
          component={RouterNavLink}
          to="/units"
          label="Юниты"
          leftSection={<IconDoor size={18} />}
          onClick={close}
        />
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
