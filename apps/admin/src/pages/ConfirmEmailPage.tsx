import { Box, Button, Center, Loader, Paper, Stack, Text, Title } from '@mantine/core'
import { useV1ConfirmEmailRetrieve } from '@innos/api'
import { IconCircleCheck, IconCircleX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { extractErrorMessage } from '../shared/api/error'

export function ConfirmEmailPage() {
  const { t } = useTranslation()
  const { token } = useParams<{ token: string }>()
  const query = useV1ConfirmEmailRetrieve(token ?? '', {
    query: { enabled: Boolean(token), retry: false },
  })

  return (
    <Box mih="100vh" bg="gray.0" py="xl">
      <Center mih="100vh">
        <Paper withBorder shadow="sm" p="xl" radius="md" w={420}>
          <Stack align="center" gap="md" ta="center">
            {query.isLoading && <Loader />}

            {query.isSuccess && (
              <>
                <IconCircleCheck size={40} color="var(--mantine-color-green-6)" />
                <Title order={4}>{t('auth.confirmEmailSuccessTitle')}</Title>
                <Text size="sm" c="dimmed">
                  {t('auth.confirmEmailSuccessMessage')}
                </Text>
                <Button component={Link} to="/login">
                  {t('auth.goToLoginButton')}
                </Button>
              </>
            )}

            {query.isError && (
              <>
                <IconCircleX size={40} color="var(--mantine-color-red-6)" />
                <Title order={4}>{t('auth.confirmEmailErrorTitle')}</Title>
                <Text size="sm" c="dimmed">
                  {extractErrorMessage(query.error)}
                </Text>
                <Button component={Link} to="/login" variant="default">
                  {t('auth.goToLoginButton')}
                </Button>
              </>
            )}
          </Stack>
        </Paper>
      </Center>
    </Box>
  )
}
