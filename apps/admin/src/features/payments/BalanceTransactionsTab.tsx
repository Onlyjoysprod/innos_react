import { Badge, Box, Button, Card, Group, Pagination, Stack, Text } from '@mantine/core'
import { TransactionTypeEnum, useV1DashboardStatsRetrieve, useV1TransactionsList } from '@innos/api'
import { useDisclosure } from '@mantine/hooks'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NoOwnerSelectedNotice } from '../superuser/NoOwnerSelectedNotice'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { extractErrorMessage } from '../../shared/api/error'
import { formatMoney } from '../../shared/utils/currency'
import { formatDateTimeRu } from '../../shared/utils/date'
import { TopUpBalanceModal } from './TopUpBalanceModal'

const gridColumns = '1fr 1fr 2fr 1fr'

// Положительное/отрицательное значение читается прямо из знака amount, а не
// из transaction_type — паттерн amount на backend уже допускает знак
// (^-?\d{0,8}...), поэтому это остаётся корректным независимо от того, какие типы
// backend считает дебетом, а какие — кредитом.
const TYPE_COLORS: Record<string, string> = {
  [TransactionTypeEnum.deposit]: 'green',
  [TransactionTypeEnum.refund]: 'green',
  [TransactionTypeEnum.withdrawal]: 'gray',
  [TransactionTypeEnum.subscription]: 'gray',
  [TransactionTypeEnum.commission]: 'gray',
}

interface BalanceTransactionsTabProps {
  stickyTop: number
  blockedForSuperuser: boolean
  // Отдельно от `blockedForSuperuser`, потому что этот флаг читается как false, пока
  // родительский `me` ещё загружается (неизвестно, а не подтверждённо разблокировано) —
  // запуск этих act-as-запросов на этом false вернёт 400 для суперпользователя,
  // который ещё не выбрал владельца, за один тик до того, как флаг переключится
  // в true. `queriesEnabled` дополнительно требует, чтобы `me` уже разрешился.
  queriesEnabled: boolean
}

export function BalanceTransactionsTab({ stickyTop, blockedForSuperuser, queriesEnabled }: BalanceTransactionsTabProps) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [topUpOpened, { open: openTopUp, close: closeTopUp }] = useDisclosure(false)

  const { data: stats } = useV1DashboardStatsRetrieve(undefined, {
    query: { enabled: queriesEnabled },
  })
  const { data, isLoading, isFetching, isError, error, refetch } = useV1TransactionsList(
    { page },
    { query: { placeholderData: keepPreviousData, enabled: queriesEnabled } },
  )

  if (blockedForSuperuser) {
    return <NoOwnerSelectedNotice />
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  return (
    <Stack gap="md">
      {stats && (
        <Card withBorder padding="md">
          <Group justify="space-between" align="center">
            <div>
              <Text size="sm" c="dimmed">
                {t('payments.balance.currentBalanceLabel')}
              </Text>
              <Text fw={700} size="xl">
                {formatMoney(stats.balance, 'RUB')}
              </Text>
            </div>
            <Button onClick={openTopUp}>{t('payments.balance.topUp.button')}</Button>
          </Group>
        </Card>
      )}

      <TopUpBalanceModal opened={topUpOpened} onClose={closeTopUp} />

      <Box pos="relative">
        <Box visibleFrom="sm">
          <Box
            style={{
              ...stickyListHeaderStyle(stickyTop),
              display: 'grid',
              gridTemplateColumns: gridColumns,
            }}
          >
            <Text fw={600} size="sm">
              {t('payments.balance.columnType')}
            </Text>
            <Text fw={600} size="sm">
              {t('payments.balance.columnAmount')}
            </Text>
            <Text fw={600} size="sm">
              {t('payments.balance.columnDescription')}
            </Text>
            <Text fw={600} size="sm">
              {t('payments.balance.columnDate')}
            </Text>
          </Box>
          {data?.results.map((transaction) => (
            <Box
              key={transaction.id}
              className="list-grid-row"
              style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
            >
              <Badge color={TYPE_COLORS[transaction.transaction_type] ?? 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                {t(`payments.balance.type.${transaction.transaction_type}`)}
              </Badge>
              <Text size="sm" c={Number(transaction.amount) < 0 ? 'red' : 'green'} fw={500}>
                {Number(transaction.amount) > 0 ? '+' : ''}
                {formatMoney(transaction.amount, 'RUB')}
              </Text>
              <Text size="sm" c="dimmed">
                {transaction.description || '—'}
              </Text>
              <Text size="xs" c="dimmed">
                {formatDateTimeRu(transaction.created_at)}
              </Text>
            </Box>
          ))}
        </Box>

        <Stack gap="xs" hiddenFrom="sm">
          {data?.results.map((transaction) => (
            <Card key={transaction.id} withBorder padding="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  <Badge color={TYPE_COLORS[transaction.transaction_type] ?? 'gray'} variant="light">
                    {t(`payments.balance.type.${transaction.transaction_type}`)}
                  </Badge>
                  {transaction.description && (
                    <Text size="xs" c="dimmed" mt={4}>
                      {transaction.description}
                    </Text>
                  )}
                  <Text size="xs" c="dimmed">
                    {formatDateTimeRu(transaction.created_at)}
                  </Text>
                </div>
                <Text size="sm" c={Number(transaction.amount) < 0 ? 'red' : 'green'} fw={600}>
                  {Number(transaction.amount) > 0 ? '+' : ''}
                  {formatMoney(transaction.amount, 'RUB')}
                </Text>
              </Group>
            </Card>
          ))}
        </Stack>

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('payments.balance.empty')}
          </Text>
        )}

        {totalPages > 1 && (
          <Group justify="center" mt="md">
            <Pagination value={page} onChange={setPage} total={totalPages} disabled={isFetching} />
          </Group>
        )}
      </Box>
    </Stack>
  )
}
