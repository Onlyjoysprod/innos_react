import { zodResolver } from '@hookform/resolvers/zod'
import {
  ActionIcon,
  Avatar,
  Badge,
  Button,
  Card,
  FileButton,
  Group,
  NumberInput,
  PasswordInput,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { notifications } from '@mantine/notifications'
import {
  CurrencyEnum,
  LanguageEnum,
  getV1UsersMeRetrieveQueryKey,
  useV1TariffsRetrieve,
  useV1UsersMeAvatarCreate,
  useV1UsersMeAvatarDestroy,
  useV1UsersMeChangePasswordCreate,
  useV1UsersMeRetrieve,
  useV1UsersMeUpdatePartialUpdate,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'
import { IconCamera, IconTrash, IconUser } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { extractErrorMessage } from '../shared/api/error'
import { FieldLabel } from '../shared/ui/FieldLabel'
import { PhoneInput } from '../shared/ui/PhoneInput'
import { filterTimezoneOptions, getTimezoneOptions } from '../shared/utils/timezone'

const timezoneOptions = getTimezoneOptions()

function getCurrencyOptions(t: TFunction) {
  return Object.values(CurrencyEnum).map((value) => ({
    value,
    label: t(`profile.currency.${value}`, { defaultValue: value }),
  }))
}

function getLanguageOptions(t: TFunction) {
  return Object.values(LanguageEnum).map((value) => ({
    value,
    label: t(`profile.language.${value}`, { defaultValue: value }),
  }))
}

function createProfileSchema(t: TFunction) {
  return z.object({
    email: z.string().min(1, t('profile.emailRequired')).email(t('profile.emailInvalid')),
    phone: z.string().min(1, t('profile.phoneRequired')),
    company_name: z.string().min(1, t('profile.companyNameRequired')),
    auto_renew: z.boolean(),
  })
}

type ProfileFormValues = z.infer<ReturnType<typeof createProfileSchema>>

const childAgeSchema = z.object({
  child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
  child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
})

type ChildAgeFormValues = z.infer<typeof childAgeSchema>

const legalInfoSchema = z.object({
  legal_name: z.string().max(500).optional(),
  inn: z.string().optional(),
  ogrn: z.string().max(15).optional(),
  legal_address: z.string().max(500).optional(),
})

type LegalInfoFormValues = z.infer<typeof legalInfoSchema>

const accountDefaultsSchema = z.object({
  timezone: z.string().min(1),
  currency: z.string().min(1),
  language: z.string().min(1),
  check_in_time: z.string().min(1),
  check_out_time: z.string().min(1),
})

type AccountDefaultsFormValues = z.infer<typeof accountDefaultsSchema>

function createPasswordSchema(t: TFunction) {
  return z
    .object({
      old_password: z.string().min(1, t('profile.oldPasswordRequired')),
      new_password: z.string().min(8, t('profile.newPasswordMin')),
      new_password_confirm: z.string().min(1, t('profile.newPasswordConfirmRequired')),
    })
    .refine((data) => data.new_password === data.new_password_confirm, {
      message: t('profile.passwordMismatch'),
      path: ['new_password_confirm'],
    })
}

type PasswordFormValues = z.infer<ReturnType<typeof createPasswordSchema>>

function AvatarUploader() {
  const { data: user } = useV1UsersMeRetrieve()
  const queryClient = useQueryClient()

  const invalidateUser = () =>
    queryClient.invalidateQueries({ queryKey: getV1UsersMeRetrieveQueryKey() })

  const uploadMutation = useV1UsersMeAvatarCreate({ mutation: { onSuccess: invalidateUser } })
  const deleteMutation = useV1UsersMeAvatarDestroy({ mutation: { onSuccess: invalidateUser } })

  const handleUpload = async (file: File | null) => {
    if (!file) return
    try {
      await uploadMutation.mutateAsync({ data: { file } })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const isBusy = uploadMutation.isPending || deleteMutation.isPending

  return (
    <div style={{ position: 'relative' }}>
      <Avatar src={user?.avatar_url} size={64} radius="xl" color="blue">
        <IconUser size={28} />
      </Avatar>
      <Group gap={4} mt={6} justify="center">
        <FileButton onChange={handleUpload} accept="image/*">
          {(props) => (
            <ActionIcon {...props} size="sm" variant="light" loading={uploadMutation.isPending}>
              <IconCamera size={14} />
            </ActionIcon>
          )}
        </FileButton>
        {user?.avatar_url && (
          <ActionIcon
            size="sm"
            variant="light"
            color="red"
            onClick={handleDelete}
            loading={deleteMutation.isPending}
            disabled={isBusy}
          >
            <IconTrash size={14} />
          </ActionIcon>
        )}
      </Group>
    </div>
  )
}

function ProfileForm() {
  const { t } = useTranslation()
  const { data: user } = useV1UsersMeRetrieve()
  const updateMutation = useV1UsersMeUpdatePartialUpdate()
  // Auto-renew is only ever meaningful on a paid tariff (a trial can't
  // renew itself — see accounts/serializers.py's own validation rejecting
  // auto_renew=True while tariff.is_trial). Fetched separately since
  // User.tariff is just an id, not the full Tariff object. is_trial now
  // lives on the nested plan (Tariff/TariffPlan split), not on Tariff itself.
  const tariffQuery = useV1TariffsRetrieve(user?.tariff ?? 0, {
    query: { enabled: user?.tariff != null },
  })
  const isTrialTariff = tariffQuery.data?.plan.is_trial ?? true

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(createProfileSchema(t)),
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
      notifications.show({ color: 'green', message: t('profile.updatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Group gap="md" align="flex-start">
          <AvatarUploader />
          <div>
            <Title order={4}>{t('profile.title')}</Title>
            <Group gap="xs" mt={4}>
              <Text size="sm" c="dimmed">
                {user?.username}
              </Text>
              {user?.is_subscription_active && (
                <Badge color="green" variant="light" size="sm">
                  {t('profile.subscriptionActiveBadge')}
                </Badge>
              )}
            </Group>
          </div>
        </Group>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm">
            <Group grow>
              <TextInput
                label={t('profile.emailLabel')}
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
            </Group>

            <TextInput
              label={t('profile.companyNameLabel')}
              withAsterisk
              error={errors.company_name?.message}
              {...register('company_name')}
            />

            {!isTrialTariff && (
              <Controller
                name="auto_renew"
                control={control}
                render={({ field }) => (
                  <Switch
                    label={t('profile.autoRenewLabel')}
                    description={t('profile.autoRenewInDevelopment')}
                    disabled
                    checked={field.value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                  />
                )}
              />
            )}

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                {t('common.save')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

function LegalInfoForm() {
  const { t } = useTranslation()
  const { data: user } = useV1UsersMeRetrieve()
  const updateMutation = useV1UsersMeUpdatePartialUpdate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LegalInfoFormValues>({
    resolver: zodResolver(legalInfoSchema),
    values: {
      legal_name: user?.legal_name ?? '',
      inn: user?.inn ?? '',
      ogrn: user?.ogrn ?? '',
      legal_address: user?.legal_address ?? '',
    },
  })

  const onSubmit = async (values: LegalInfoFormValues) => {
    try {
      await updateMutation.mutateAsync({
        data: {
          legal_name: values.legal_name || null,
          inn: values.inn || null,
          ogrn: values.ogrn || null,
          legal_address: values.legal_address || null,
        },
      })
      notifications.show({ color: 'green', message: t('profile.legalUpdatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Title order={4}>{t('profile.legalSectionTitle')}</Title>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm">
            <TextInput
              label={
                <FieldLabel text={t('profile.legalNameLabel')} hint={t('profile.legalNameHint')} />
              }
              error={errors.legal_name?.message}
              {...register('legal_name')}
            />

            <Group grow>
              <TextInput
                label={t('profile.innLabel')}
                error={errors.inn?.message}
                {...register('inn')}
              />
              <TextInput
                label={t('profile.ogrnLabel')}
                error={errors.ogrn?.message}
                {...register('ogrn')}
              />
            </Group>

            <TextInput
              label={t('profile.legalAddressLabel')}
              error={errors.legal_address?.message}
              {...register('legal_address')}
            />

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                {t('common.save')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

function AccountDefaultsForm() {
  const { t } = useTranslation()
  const { data: user } = useV1UsersMeRetrieve()
  const updateMutation = useV1UsersMeUpdatePartialUpdate()
  const currencyOptions = getCurrencyOptions(t)
  const languageOptions = getLanguageOptions(t)

  const {
    handleSubmit,
    control,
    register,
    formState: { isSubmitting },
  } = useForm<AccountDefaultsFormValues>({
    resolver: zodResolver(accountDefaultsSchema),
    values: {
      timezone: user?.timezone ?? 'Europe/Moscow',
      currency: user?.currency ?? CurrencyEnum.RUB,
      language: user?.language ?? LanguageEnum.ru,
      check_in_time: user?.check_in_time?.slice(0, 5) ?? '14:00',
      check_out_time: user?.check_out_time?.slice(0, 5) ?? '12:00',
    },
  })

  const onSubmit = async (values: AccountDefaultsFormValues) => {
    try {
      await updateMutation.mutateAsync({
        // currency is display-only here (disabled field, set once at
        // registration) — UserProfileUpdateRequest no longer accepts it.
        data: {
          timezone: values.timezone,
          language: values.language as (typeof LanguageEnum)[keyof typeof LanguageEnum],
          check_in_time: values.check_in_time,
          check_out_time: values.check_out_time,
        },
      })
      notifications.show({ color: 'green', message: t('profile.defaultsUpdatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Title order={4}>{t('profile.defaultsSectionTitle')}</Title>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm">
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
                    label={
                      <FieldLabel text={t('profile.currencyLabel')} hint={t('profile.currencyHint')} />
                    }
                    data={currencyOptions}
                    value={field.value}
                    onChange={(value) => field.onChange(value ?? '')}
                    disabled
                  />
                )}
              />
              <Controller
                name="language"
                control={control}
                render={({ field }) => (
                  <Select
                    label={
                      <FieldLabel text={t('profile.languageLabel')} hint={t('profile.languageHint')} />
                    }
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

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                {t('common.save')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

function ChildAgeSettingsForm() {
  const { t } = useTranslation()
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
      notifications.show({ color: 'green', message: t('profile.childAgeUpdatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Title order={4}>{t('profile.childAgeSectionTitle')}</Title>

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
                        text={t('common.childAgeFromLabel')}
                        hint={t('profile.childAgeFromHint')}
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
                    label={
                      <FieldLabel
                        text={t('common.childAgeToLabel')}
                        hint={t('common.childAgeToHint')}
                      />
                    }
                    min={0}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                  />
                )}
              />
            </Group>

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                {t('common.save')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

function PasswordForm() {
  const { t } = useTranslation()
  const changePasswordMutation = useV1UsersMeChangePasswordCreate()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(createPasswordSchema(t)),
  })

  const onSubmit = async (values: PasswordFormValues) => {
    try {
      await changePasswordMutation.mutateAsync({
        data: {
          old_password: values.old_password,
          new_password: values.new_password,
          new_password_confirm: values.new_password_confirm,
        },
      })
      notifications.show({ color: 'green', message: t('profile.passwordUpdatedMessage') })
      reset()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Title order={4}>{t('profile.passwordSectionTitle')}</Title>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap="sm">
            <PasswordInput
              label={t('profile.oldPasswordLabel')}
              autoComplete="current-password"
              error={errors.old_password?.message}
              {...register('old_password')}
            />
            <Group grow>
              <PasswordInput
                label={t('profile.newPasswordLabel')}
                autoComplete="new-password"
                error={errors.new_password?.message}
                {...register('new_password')}
              />
              <PasswordInput
                label={t('profile.newPasswordConfirmLabel')}
                autoComplete="new-password"
                error={errors.new_password_confirm?.message}
                {...register('new_password_confirm')}
              />
            </Group>

            <Group justify="flex-end">
              <Button type="submit" loading={isSubmitting}>
                {t('profile.changePasswordButton')}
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
      <LegalInfoForm />
      <AccountDefaultsForm />
      <ChildAgeSettingsForm />
      <PasswordForm />
    </Stack>
  )
}
