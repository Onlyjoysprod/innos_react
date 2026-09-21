import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Box,
  Button,
  Center,
  Divider,
  Group,
  NumberInput,
  Paper,
  PasswordInput,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { CurrencyEnum, LanguageEnum, useV1RegisterCreate } from '@innos/api'
import { IconAlertCircle, IconMailCheck } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { extractErrorMessage } from '../shared/api/error'
import { ResendConfirmationButton } from '../features/auth/ResendConfirmationButton'
import { markJustRegistered } from '../features/tariffs/pendingTariffStorage'
import {
  accountDefaultsSchema,
  childAgeSchema,
  getCurrencyOptions,
  getLanguageOptions,
  legalInfoSchema,
} from '../shared/schemas/optionalProfileFields'
import { FieldLabel } from '../shared/ui/FieldLabel'
import { PhoneInput } from '../shared/ui/PhoneInput'
import { filterTimezoneOptions, getTimezoneOptions } from '../shared/utils/timezone'

const timezoneOptions = getTimezoneOptions()

function createRegisterSchema(t: TFunction) {
  return z
    .object({
      username: z
        .string()
        .min(1, t('auth.registerUsernameRequired'))
        .max(150)
        .regex(/^[\w.@+-]+$/, t('auth.usernameInvalid')),
      email: z.string().min(1, t('profile.emailRequired')).email(t('profile.emailInvalid')),
      phone: z.string().min(1, t('profile.phoneRequired')),
      company_name: z.string().min(1, t('profile.companyNameRequired')),
      password: z.string().min(8, t('profile.newPasswordMin')),
      password_confirm: z.string().min(1, t('profile.newPasswordConfirmRequired')),
    })
    .merge(legalInfoSchema)
    .merge(accountDefaultsSchema)
    .merge(childAgeSchema)
    .refine((data) => data.password === data.password_confirm, {
      message: t('profile.passwordMismatch'),
      path: ['password_confirm'],
    })
}

type RegisterFormValues = z.infer<ReturnType<typeof createRegisterSchema>>

export function RegisterPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  // Какой бы платный тариф ни передала будущая landing-страница по ссылке
  // сюда — запоминается только на клиенте (почему — см. собственный
  // комментарий в pendingTariffStorage: backend не умеет его сохранять,
  // регистрация всегда приземляется на пробный тариф).
  const linkedTariffId = (() => {
    const raw = searchParams.get('tariff')
    const parsed = raw ? Number(raw) : NaN
    return Number.isFinite(parsed) ? parsed : null
  })()

  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const registerMutation = useV1RegisterCreate()
  const currencyOptions = getCurrencyOptions(t)
  const languageOptions = getLanguageOptions(t)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(createRegisterSchema(t)),
    defaultValues: {
      username: '',
      email: '',
      phone: '',
      company_name: '',
      password: '',
      password_confirm: '',
      legal_name: '',
      inn: '',
      ogrn: '',
      legal_address: '',
      timezone: 'Europe/Moscow',
      currency: CurrencyEnum.RUB,
      language: LanguageEnum.ru,
      check_in_time: '14:00',
      check_out_time: '12:00',
      child_price_age_from: null,
      child_price_age_to: null,
    },
  })

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null)
    try {
      const result = await registerMutation.mutateAsync({
        data: {
          username: values.username,
          email: values.email,
          phone: values.phone,
          company_name: values.company_name,
          password: values.password,
          password_confirm: values.password_confirm,
          legal_name: values.legal_name || null,
          inn: values.inn || null,
          ogrn: values.ogrn || null,
          legal_address: values.legal_address || null,
          timezone: values.timezone,
          language: values.language as (typeof LanguageEnum)[keyof typeof LanguageEnum],
          check_in_time: values.check_in_time,
          check_out_time: values.check_out_time,
          child_price_age_from: values.child_price_age_from ?? null,
          child_price_age_to: values.child_price_age_to ?? null,
          // Намеренно без tariff_id — выбранный платный тариф всё равно не
          // может быть запомнен backend'ом (см. pendingTariffStorage),
          // поэтому регистрация всегда заканчивается на дефолтном пробном
          // тарифе, а приветственный промпт после первого входа по-настоящему
          // предлагает связанный тариф.
        },
      })
      markJustRegistered(linkedTariffId)
      setRegisteredEmail(result.email)
    } catch (error) {
      setServerError(extractErrorMessage(error))
    }
  }

  if (registeredEmail) {
    return (
      <Box mih="100vh" bg="gray.0" py="xl">
        <Center mih="100vh">
          <Paper withBorder shadow="sm" p="xl" radius="md" w={420}>
            <Stack align="center" gap="md" ta="center">
              <IconMailCheck size={40} color="var(--mantine-color-green-6)" />
              <Title order={4}>{t('auth.registerSuccessTitle')}</Title>
              <Text size="sm" c="dimmed">
                {t('auth.registerSuccessMessage', { email: registeredEmail })}
              </Text>
              <Button component={Link} to="/login">
                {t('auth.backToLoginButton')}
              </Button>
              <ResendConfirmationButton email={registeredEmail} />
            </Stack>
          </Paper>
        </Center>
      </Box>
    )
  }

  return (
    <Box mih="100vh" bg="gray.0" py="xl">
      <Center>
        <Paper withBorder shadow="sm" p="xl" radius="md" w={560}>
          <Title order={3} ta="center">
            {t('auth.registerTitlePrefix')}inn
            <Text component="span" fw={700} c="accent.6" inherit>
              OS
            </Text>
          </Title>
          <Text c="dimmed" ta="center" size="sm" mt={4}>
            {t('auth.registerSubtitle')}
          </Text>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack gap="md" mt="md">
              {serverError && (
                <Alert color="red" icon={<IconAlertCircle size={16} />}>
                  {serverError}
                </Alert>
              )}

              <Stack gap="sm">
                <Title order={5}>{t('auth.requiredSectionTitle')}</Title>

                <TextInput
                  label={t('auth.registerUsernameLabel')}
                  autoComplete="username"
                  withAsterisk
                  error={errors.username?.message}
                  {...register('username')}
                />
                <TextInput
                  label={t('profile.emailLabel')}
                  autoComplete="email"
                  withAsterisk
                  error={errors.email?.message}
                  {...register('email')}
                />
                <Controller
                  name="phone"
                  control={control}
                  render={({ field }) => (
                    <PhoneInput
                      label={t('profile.phoneLabel')}
                      required
                      error={errors.phone?.message}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
                <TextInput
                  label={t('profile.companyNameLabel')}
                  withAsterisk
                  error={errors.company_name?.message}
                  {...register('company_name')}
                />
                <Group grow>
                  <PasswordInput
                    label={t('auth.passwordLabel')}
                    autoComplete="new-password"
                    withAsterisk
                    error={errors.password?.message}
                    {...register('password')}
                  />
                  <PasswordInput
                    label={t('profile.newPasswordConfirmLabel')}
                    autoComplete="new-password"
                    withAsterisk
                    error={errors.password_confirm?.message}
                    {...register('password_confirm')}
                  />
                </Group>
              </Stack>

              <Divider />

              <Stack gap="sm">
                <div>
                  <Title order={5}>{t('auth.optionalSectionTitle')}</Title>
                  <Text size="xs" c="dimmed">
                    {t('auth.optionalSectionHint')}
                  </Text>
                </div>

                <TextInput
                  label={<FieldLabel text={t('profile.legalNameLabel')} hint={t('profile.legalNameHint')} />}
                  {...register('legal_name')}
                />
                <Group grow>
                  <TextInput label={t('profile.innLabel')} {...register('inn')} />
                  <TextInput label={t('profile.ogrnLabel')} {...register('ogrn')} />
                </Group>
                <TextInput label={t('profile.legalAddressLabel')} {...register('legal_address')} />

                <Controller
                  name="timezone"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label={<FieldLabel text={t('profile.timezoneLabel')} hint={t('profile.timezoneHint')} />}
                      searchable
                      filter={filterTimezoneOptions}
                      data={timezoneOptions}
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? '')}
                    />
                  )}
                />

                <Group grow>
                  <Controller
                    name="currency"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label={<FieldLabel text={t('profile.currencyLabel')} hint={t('profile.currencyHint')} />}
                        data={currencyOptions}
                        value={field.value}
                        onChange={(value) => field.onChange(value ?? '')}
                      />
                    )}
                  />
                  <Controller
                    name="language"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label={<FieldLabel text={t('profile.languageLabel')} hint={t('profile.languageHint')} />}
                        data={languageOptions}
                        value={field.value}
                        onChange={(value) => field.onChange(value ?? '')}
                      />
                    )}
                  />
                </Group>

                <Group grow>
                  <TimeInput label={t('profile.checkInLabel')} {...register('check_in_time')} />
                  <TimeInput label={t('profile.checkOutLabel')} {...register('check_out_time')} />
                </Group>

                <Group grow>
                  <Controller
                    name="child_price_age_from"
                    control={control}
                    render={({ field }) => (
                      <NumberInput
                        label={<FieldLabel text={t('common.childAgeFromLabel')} hint={t('profile.childAgeFromHint')} />}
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
                        label={<FieldLabel text={t('common.childAgeToLabel')} hint={t('common.childAgeToHint')} />}
                        min={0}
                        value={field.value ?? ''}
                        onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                      />
                    )}
                  />
                </Group>
              </Stack>

              <Button type="submit" fullWidth mt="xs" loading={isSubmitting}>
                {t('auth.registerButton')}
              </Button>

              <Text ta="center" size="sm">
                {t('auth.haveAccountPrompt')}{' '}
                <Text component={Link} to="/login" c="accent.6" inherit>
                  {t('auth.loginLinkText')}
                </Text>
              </Text>
            </Stack>
          </form>
        </Paper>
      </Center>
    </Box>
  )
}
