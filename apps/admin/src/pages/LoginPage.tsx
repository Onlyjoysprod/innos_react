import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Button,
  Center,
  Checkbox,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { IconAlertCircle } from '@tabler/icons-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { extractErrorMessage } from '../shared/api/error'
import { login } from '../features/auth/api'
import { useAuthStore } from '../features/auth/store'

function createLoginSchema(t: TFunction) {
  return z.object({
    username: z.string().min(1, t('auth.usernameRequired')),
    password: z.string().min(1, t('auth.passwordRequired')),
  })
}

type LoginFormValues = z.infer<ReturnType<typeof createLoginSchema>>

export function LoginPage() {
  const navigate = useNavigate()
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated)
  const [serverError, setServerError] = useState<string | null>(null)
  const [rememberMe, setRememberMe] = useState(false)
  const { t } = useTranslation()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(createLoginSchema(t)),
  })

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null)
    try {
      const tokens = await login({ ...values, remember_me: rememberMe })
      setAuthenticated(tokens.access)
      navigate('/admin', { replace: true })
    } catch (error) {
      setServerError(extractErrorMessage(error))
    }
  }

  return (
    <Center h="100vh" bg="gray.0">
      <Paper withBorder shadow="sm" p="xl" radius="md" w={360}>
        <Title order={3} ta="center">
          {t('auth.loginTitlePrefix')}inn<Text component="span" fw={700} c="accent.6" inherit>OS</Text>
        </Title>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm" mt="md">
            {serverError && (
              <Alert color="red" icon={<IconAlertCircle size={16} />}>
                {serverError}
              </Alert>
            )}

            <TextInput
              label={t('auth.usernameLabel')}
              autoComplete="username"
              autoFocus
              error={errors.username?.message}
              {...register('username')}
            />

            <PasswordInput
              label={t('auth.passwordLabel')}
              autoComplete="current-password"
              error={errors.password?.message}
              {...register('password')}
            />

            <Checkbox
              label={t('auth.rememberMeLabel')}
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.currentTarget.checked)}
            />

            <Button type="submit" fullWidth mt="xs" loading={isSubmitting}>
              {t('auth.loginButton')}
            </Button>

            <Text ta="center" size="sm">
              <Text component={Link} to="/forgot-password" c="accent.6" inherit>
                {t('auth.forgotPasswordLinkText')}
              </Text>
            </Text>

            <Text ta="center" size="sm">
              {t('auth.noAccountPrompt')}{' '}
              <Text component={Link} to="/register" c="accent.6" inherit>
                {t('auth.registerLinkText')}
              </Text>
            </Text>
          </Stack>
        </form>
      </Paper>
    </Center>
  )
}
