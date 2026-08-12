import { Box, Button, Center, Loader, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { useV1ConfirmEmailRetrieve } from '@innos/api'
import { IconCircleCheck, IconCircleX } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { ResendConfirmationButton } from '../features/auth/ResendConfirmationButton'
import { extractErrorMessage } from '../shared/api/error'

const emailSchema = z.string().email()

export function ConfirmEmailPage() {
  const { t } = useTranslation()
  const { token } = useParams<{ token: string }>()
  const query = useV1ConfirmEmailRetrieve(token ?? '', {
    query: { enabled: Boolean(token), retry: false },
  })
  const [showResendForm, setShowResendForm] = useState(false)
  const [resendEmail, setResendEmail] = useState('')
  const resendEmailValid = emailSchema.safeParse(resendEmail).success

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

                {!showResendForm && (
                  <Button variant="subtle" size="sm" onClick={() => setShowResendForm(true)}>
                    {t('auth.resendConfirmationLinkText')}
                  </Button>
                )}

                {showResendForm && (
                  <Stack gap="xs" w="100%">
                    <TextInput
                      placeholder={t('profile.emailLabel')}
                      value={resendEmail}
                      onChange={(event) => setResendEmail(event.currentTarget.value)}
                      autoFocus
                    />
                    {resendEmailValid && <ResendConfirmationButton email={resendEmail} />}
                  </Stack>
                )}
              </>
            )}
          </Stack>
        </Paper>
      </Center>
    </Box>
  )
}
