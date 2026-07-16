import { Text, Title } from '@mantine/core'

export function DashboardPage() {
  return (
    <>
      <Title order={2}>Дашборд</Title>
      <Text c="dimmed" mt="xs">
        Здесь будет сводка по бронированиям и отелям.
      </Text>
    </>
  )
}
