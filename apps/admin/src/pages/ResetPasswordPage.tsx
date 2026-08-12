import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Box,
  Button,
  Center,
  Loader,
  Paper,
  PasswordInput,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useV1PasswordResetConfirmCreate, useV1PasswordResetConfirmRetrieve } from '@innos/api'
import { IconAlertCircle, IconCircleCheck, IconCircleX } from '@tabler/icons-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { extractErrorMessage } from '../shared/api/error'

function createResetPasswordSchema(t: TFunction) {
  return z
    .object({
      new_password: z.string().min(8, t('profile.newPasswordMin')),
      new_password_confirm: z.string().min(1, t('profile.newPasswordConfirmRequired')),
    })
    .refine((data) => data.new_password === data.new_password_confirm, {
      message: t('profile.passwordMismatch'),
      path: ['new_password_confirm'],
    })
}

type ResetPasswordFormValues = z.infer<ReturnType<typeof createResetPasswordSchema>>

export function ResetPasswordPage() {
  const { t } = useTranslation()
  const { uidb64, token } = useParams<{ uidb64: string; token: string }>()
  const [done, setDone] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const tokenCheck = useV1PasswordResetConfirmRetrieve(uidb64 ?? '', token ?? '', {
    query: { enabled: Boolean(uidb64 && token), retry: false },
  })
  const confirmMutation = useV1PasswordResetConfirmCreate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(createResetPasswordSchema(t)),
  })

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (!uidb64 || !token) return
    setServerError(null)
    try {
      await confirmMutation.mutateAsync({
        data: { uidb64, token, new_password: values.new_password, new_password_confirm: values.new_password_confirm },
      })
      setDone(true)
    } catch (error) {
      setServerError(extractErrorMessage(error))
    }
  }

  return (
    <Box mih="100vh" bg="gray.0" py="xl">
      <Center mih="100vh">
        <Paper withBorder shadow="sm" p="xl" radius="md" w={done || tokenCheck.isError ? 420 : 360}>
          {tokenCheck.isLoading && (
            <Center>
              <Loader />
            </Center>
          )}

          {tokenCheck.isError && (
            <Stack align="center" gap="md" ta="center">
              <IconCircleX size={40} color="var(--mantine-color-red-6)" />
              <Title order={4}>{t('auth.resetPasswordInvalidTitle')}</Title>
              <Text size="sm" c="dimmed">
                {extractErrorMessage(tokenCheck.error)}
              </Text>
              <Button component={Link} to="/forgot-password">
                {t('auth.resetPasswordRequestNewLink')}
              </Button>
            </Stack>
          )}

          {tokenCheck.isSuccess && done && (
            <Stack align="center" gap="md" ta="center">
              <IconCircleCheck size={40} color="var(--mantine-color-green-6)" />
              <Title order={4}>{t('auth.resetPasswordSuccessTitle')}</Title>
              <Text size="sm" c="dimmed">
                {t('auth.resetPasswordSuccessMessage')}
              </Text>
              <Button component={Link} to="/login">
                {t('auth.goToLoginButton')}
              </Button>
            </Stack>
          )}

          {tokenCheck.isSuccess && !done && (
            <>
              <Title order={3} ta="center">
                {t('auth.resetPasswordTitle')}
              </Title>

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <Stack gap="sm" mt="md">
                  {serverError && (
                    <Alert color="red" icon={<IconAlertCircle size={16} />}>
                      {serverError}
                    </Alert>
                  )}

                  <PasswordInput
                    label={t('profile.newPasswordLabel')}
                    autoComplete="new-password"
                    autoFocus
                    error={errors.new_password?.message}
                    {...register('new_password')}
                  />
                  <PasswordInput
                    label={t('profile.newPasswordConfirmLabel')}
                    autoComplete="new-password"
                    error={errors.new_password_confirm?.message}
                    {...register('new_password_confirm')}
                  />

                  <Button type="submit" fullWidth mt="xs" loading={isSubmitting}>
                    {t('auth.resetPasswordButton')}
                  </Button>
                </Stack>
              </form>
            </>
          )}
        </Paper>
      </Center>
    </Box>
  )
}
