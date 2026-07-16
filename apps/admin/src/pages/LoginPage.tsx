import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Button,
  Center,
  Paper,
  PasswordInput,
  Stack,
  TextInput,
  Title,
} from '@mantine/core'
import { IconAlertCircle } from '@tabler/icons-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { extractErrorMessage } from '../shared/api/error'
import { login } from '../features/auth/api'
import { useAuthStore } from '../features/auth/store'

const loginSchema = z.object({
  username: z.string().min(1, 'Введите имя пользователя или email'),
  password: z.string().min(1, 'Введите пароль'),
})

type LoginFormValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const navigate = useNavigate()
  const setTokens = useAuthStore((state) => state.setTokens)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null)
    try {
      const tokens = await login(values)
      setTokens(tokens)
      navigate('/', { replace: true })
    } catch (error) {
      setServerError(extractErrorMessage(error))
    }
  }

  return (
    <Center h="100vh" bg="gray.0">
      <Paper withBorder shadow="sm" p="xl" radius="md" w={360}>
        <Title order={3} ta="center">
          Вход в Innos
        </Title>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm" mt="md">
            {serverError && (
              <Alert color="red" icon={<IconAlertCircle size={16} />}>
                {serverError}
              </Alert>
            )}

            <TextInput
              label="Имя пользователя или email"
              autoComplete="username"
              autoFocus
              error={errors.username?.message}
              {...register('username')}
            />

            <PasswordInput
              label="Пароль"
              autoComplete="current-password"
              error={errors.password?.message}
              {...register('password')}
            />

            <Button type="submit" fullWidth mt="xs" loading={isSubmitting}>
              Войти
            </Button>
          </Stack>
        </form>
      </Paper>
    </Center>
  )
}
