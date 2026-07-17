import { ActionIcon, Button, Group, Loader, Popover, Stack, Text, TextInput } from '@mantine/core'
import { useDebouncedValue, useDisclosure } from '@mantine/hooks'
import { useV1UsersList, V1UsersListRole } from '@innos/api'
import { IconSearch, IconUserCog, IconX } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useActAsStore } from './store'

export function OwnerSwitcher() {
  const { t } = useTranslation()
  const [opened, { open, close }] = useDisclosure(false)
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const queryClient = useQueryClient()

  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const actAsUserLabel = useActAsStore((state) => state.actAsUserLabel)
  const setActAs = useActAsStore((state) => state.setActAs)
  const clearActAs = useActAsStore((state) => state.clear)

  const { data, isFetching } = useV1UsersList(
    { role: V1UsersListRole.owner, search: debouncedSearch || undefined, page: 1 },
    { query: { enabled: opened } },
  )

  // role=owner can also match superuser accounts (the two flags are independent
  // on the backend) — superusers aren't a valid "act as" target, so drop them here.
  const owners = data?.results.filter((owner) => !owner.is_superuser) ?? []

  const handleSelect = (id: number, label: string) => {
    setActAs(id, label)
    setSearch('')
    close()
    // Owner-scoped queries are keyed by URL/params, not by the act-as header,
    // so switching owners needs an explicit invalidation or the UI would keep
    // showing whatever was cached under the previous (or no) owner context.
    queryClient.invalidateQueries()
  }

  const handleClear = () => {
    clearActAs()
    close()
    queryClient.invalidateQueries()
  }

  return (
    <Popover opened={opened} onChange={(value) => (value ? open() : close())} position="bottom-end" shadow="md" width={280}>
      <Popover.Target>
        <Button
          variant={actAsUserId ? 'light' : 'default'}
          color={actAsUserId ? 'accent' : undefined}
          size="xs"
          leftSection={<IconUserCog size={14} />}
          onClick={open}
          rightSection={
            actAsUserId ? (
              <ActionIcon
                size="xs"
                variant="transparent"
                color="accent"
                component="span"
                onClick={(event) => {
                  event.stopPropagation()
                  handleClear()
                }}
                aria-label={t('superuser.clearActAs')}
              >
                <IconX size={12} />
              </ActionIcon>
            ) : undefined
          }
        >
          {actAsUserId ? actAsUserLabel : t('superuser.selectOwnerButton')}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <TextInput
            placeholder={t('superuser.searchPlaceholder')}
            leftSection={<IconSearch size={14} />}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            autoFocus
            size="sm"
          />
          <Stack gap={4} mah={240} style={{ overflowY: 'auto' }}>
            {isFetching && (
              <Group justify="center" py="sm">
                <Loader size="xs" />
              </Group>
            )}
            {!isFetching && owners.length === 0 && (
              <Text size="sm" c="dimmed" ta="center" py="sm">
                {t('superuser.noOwnersFound')}
              </Text>
            )}
            {owners.map((owner) => (
              <Button
                key={owner.id}
                variant="subtle"
                color="gray"
                justify="flex-start"
                size="sm"
                onClick={() => handleSelect(owner.id, owner.company_name || owner.username)}
              >
                <Stack gap={0} align="flex-start">
                  <Text size="sm">{owner.company_name || owner.username}</Text>
                  <Text size="xs" c="dimmed">
                    {owner.username} · {owner.email}
                  </Text>
                </Stack>
              </Button>
            ))}
          </Stack>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  )
}
