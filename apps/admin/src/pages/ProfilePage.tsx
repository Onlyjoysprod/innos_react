import { zodResolver } from '@hookform/resolvers/zod'
import {
  Badge,
  Button,
  Card,
  Group,
  NumberInput,
  PasswordInput,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useV1UsersMeRetrieve, useV1UsersMeUpdatePartialUpdate } from '@innos/api'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { useChangePassword } from '../features/profile/api'
import { extractErrorMessage } from '../shared/api/error'
import { FieldLabel } from '../shared/ui/FieldLabel'

const profileSchema = z.object({
  email: z.string().min(1, 'Введите email').email('Некорректный email'),
  phone: z.string().min(1, 'Введите телефон'),
  company_name: z.string().min(1, 'Введите название компании'),
  auto_renew: z.boolean(),
})

type ProfileFormValues = z.infer<typeof profileSchema>

const childAgeSchema = z.object({
  child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
  child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
})

type ChildAgeFormValues = z.infer<typeof childAgeSchema>

const passwordSchema = z
  .object({
    old_password: z.string().min(1, 'Введите текущий пароль'),
    new_password: z.string().min(8, 'Минимум 8 символов'),
    new_password_confirm: z.string().min(1, 'Повторите новый пароль'),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    message: 'Пароли не совпадают',
    path: ['new_password_confirm'],
  })

type PasswordFormValues = z.infer<typeof passwordSchema>

function ProfileForm() {
  const { data: user } = useV1UsersMeRetrieve()
  const updateMutation = useV1UsersMeUpdatePartialUpdate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: {
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      company_name: user?.company_name ?? '',
      auto_renew: user?.auto_renew ?? false,
    },
  })

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      await updateMutation.mutateAsync({ data: values })
      notifications.show({ color: 'green', message: 'Профиль обновлён' })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <div>
          <Title order={4}>Профиль</Title>
          <Group gap="xs" mt={4}>
            <Text size="sm" c="dimmed">
              {user?.username}
            </Text>
            {user?.is_subscription_active && (
              <Badge color="green" variant="light" size="sm">
                Подписка активна
              </Badge>
            )}
          </Group>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm">
            <Group grow>
              <TextInput
                label="Email"
                withAsterisk
                error={errors.email?.message}
                {...register('email')}
              />
              <TextInput
                label="Телефон"
                withAsterisk
                error={errors.phone?.message}
                {...register('phone')}
              />
            </Group>

            <TextInput
              label="Название компании"
              withAsterisk
              error={errors.company_name?.message}
              {...register('company_name')}
            />

            <Switch
              label="Автопродление подписки"
              description="При приближении срока окончания подписки автоматически создаётся платёж на продление"
              {...register('auto_renew')}
            />

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                Сохранить
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

function ChildAgeSettingsForm() {
  const { data: user } = useV1UsersMeRetrieve()
  const updateMutation = useV1UsersMeUpdatePartialUpdate()

  const {
    handleSubmit,
    control,
    formState: { isSubmitting },
  } = useForm<ChildAgeFormValues>({
    resolver: zodResolver(childAgeSchema),
    values: {
      child_price_age_from: user?.child_price_age_from ?? null,
      child_price_age_to: user?.child_price_age_to ?? null,
    },
  })

  const onSubmit = async (values: ChildAgeFormValues) => {
    try {
      await updateMutation.mutateAsync({ data: values })
      notifications.show({ color: 'green', message: 'Настройки детского возраста обновлены' })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Title order={4}>Общие настройки детского возраста</Title>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm">
            <Group grow>
              <Controller
                name="child_price_age_from"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={
                      <FieldLabel
                        text="Возраст от"
                        hint="Пусто — дети тарифицируются как взрослые везде, где не задано иное. Младше этого возраста — бесплатно"
                      />
                    }
                    min={0}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                  />
                )}
              />
              <Controller
                name="child_price_age_to"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={<FieldLabel text="Возраст до" hint="Включительно" />}
                    min={0}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                  />
                )}
              />
            </Group>

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                Сохранить
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

function PasswordForm() {
  const changePasswordMutation = useChangePassword()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
  })

  const onSubmit = async (values: PasswordFormValues) => {
    try {
      await changePasswordMutation.mutateAsync({
        old_password: values.old_password,
        new_password: values.new_password,
        new_password_confirm: values.new_password_confirm,
      })
      notifications.show({ color: 'green', message: 'Пароль изменён' })
      reset()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Title order={4}>Смена пароля</Title>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm">
            <PasswordInput
              label="Текущий пароль"
              autoComplete="current-password"
              error={errors.old_password?.message}
              {...register('old_password')}
            />
            <Group grow>
              <PasswordInput
                label="Новый пароль"
                autoComplete="new-password"
                error={errors.new_password?.message}
                {...register('new_password')}
              />
              <PasswordInput
                label="Повторите новый пароль"
                autoComplete="new-password"
                error={errors.new_password_confirm?.message}
                {...register('new_password_confirm')}
              />
            </Group>

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                Изменить пароль
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

export function ProfilePage() {
  return (
    <Stack gap="md" maw={640}>
      <ProfileForm />
      <ChildAgeSettingsForm />
      <PasswordForm />
    </Stack>
  )
}
