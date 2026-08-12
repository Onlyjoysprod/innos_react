import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Box, Button, Center, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { useV1PasswordResetCreate } from '@innos/api'
import { IconAlertCircle, IconMailCheck } from '@tabler/icons-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { z } from 'zod'
import { extractErrorMessage } from '../shared/api/error'

function createForgotPasswordSchema(t: TFunction) {
  return z.object({
    email: z.string().min(1, t('profile.emailRequired')).email(t('profile.emailInvalid')),
  })
}

type ForgotPasswordFormValues = z.infer<ReturnType<typeof createForgotPasswordSchema>>

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const resetMutation = useV1PasswordResetCreate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(createForgotPasswordSchema(t)),
  })

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null)
    try {
      await resetMutation.mutateAsync({ data: { email: values.email } })
      setSubmittedEmail(values.email)
    } catch (error) {
      setServerError(extractErrorMessage(error))
    }
  }

  if (submittedEmail) {
    return (
      <Box mih="100vh" bg="gray.0" py="xl">
        <Center mih="100vh">
          <Paper withBorder shadow="sm" p="xl" radius="md" w={420}>
            <Stack align="center" gap="md" ta="center">
              <IconMailCheck size={40} color="var(--mantine-color-green-6)" />
              <Title order={4}>{t('auth.forgotPasswordSuccessTitle')}</Title>
              <Text size="sm" c="dimmed">
                {t('auth.forgotPasswordSuccessMessage', { email: submittedEmail })}
              </Text>
              <Button component={Link} to="/login">
                {t('auth.backToLoginButton')}
              </Button>
            </Stack>
          </Paper>
        </Center>
      </Box>
    )
  }

  return (
    <Center h="100vh" bg="gray.0">
      <Paper withBorder shadow="sm" p="xl" radius="md" w={360}>
        <Title order={3} ta="center">
          {t('auth.forgotPasswordTitle')}
        </Title>
        <Text c="dimmed" ta="center" size="sm" mt={4}>
          {t('auth.forgotPasswordSubtitle')}
        </Text>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm" mt="md">
            {serverError && (
              <Alert color="red" icon={<IconAlertCircle size={16} />}>
                {serverError}
              </Alert>
            )}

            <TextInput
              label={t('profile.emailLabel')}
              autoComplete="email"
              autoFocus
              error={errors.email?.message}
              {...register('email')}
            />

            <Button type="submit" fullWidth mt="xs" loading={isSubmitting}>
              {t('auth.forgotPasswordButton')}
            </Button>

            <Text ta="center" size="sm">
              <Text component={Link} to="/login" c="accent.6" inherit>
                {t('auth.backToLoginButton')}
              </Text>
            </Text>
          </Stack>
        </form>
      </Paper>
    </Center>
  )
}
