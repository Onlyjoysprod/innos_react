import { Button, Checkbox, Group, Modal, PasswordInput, Stack, Switch, Text, TextInput } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { ManagerNotificationCategoriesEnum, type Staff } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { PhoneInput } from '../../shared/ui/PhoneInput'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useCreateStaff, useSetStaffHotelAccess, useSetStaffUnitAccess, useUpdateStaff } from './api'
import { StaffAccessSection } from './StaffAccessSection'

interface StaffFormModalProps {
  opened: boolean
  onClose: () => void
  staff?: Staff
  onSuccess?: () => void
}

const NOTIFICATION_CATEGORY_OPTIONS = Object.values(ManagerNotificationCategoriesEnum)

export function StaffFormModal({ opened, onClose, staff, onSuccess }: StaffFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(staff)

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [restrictToAssignedLocations, setRestrictToAssignedLocations] = useState(false)
  const [notificationCategories, setNotificationCategories] = useState<string[]>(NOTIFICATION_CATEGORY_OPTIONS)
  const [hotelIds, setHotelIds] = useState<number[]>([])
  const [unitIds, setUnitIds] = useState<number[]>([])

  useSyncEffect([opened, staff], () => {
    if (!opened) return
    setUsername('')
    setEmail('')
    setPassword('')
    setFirstName(staff?.first_name ?? '')
    setLastName(staff?.last_name ?? '')
    setPhone(staff?.phone ?? '')
    setRestrictToAssignedLocations(staff?.restrict_to_assigned_locations ?? false)
    setNotificationCategories((staff?.manager_notification_categories as string[] | undefined) ?? NOTIFICATION_CATEGORY_OPTIONS)
    setHotelIds([...(staff?.accessible_hotel_ids ?? [])])
    setUnitIds([...(staff?.accessible_unit_ids ?? [])])
  })

  const createMutation = useCreateStaff()
  const updateMutation = useUpdateStaff()
  const setHotelAccessMutation = useSetStaffHotelAccess()
  const setUnitAccessMutation = useSetStaffUnitAccess()

  const isSubmitting =
    createMutation.isPending || updateMutation.isPending || setHotelAccessMutation.isPending || setUnitAccessMutation.isPending

  const canSubmit = isEdit ? true : Boolean(username) && Boolean(email) && password.length > 0

  const handleSubmit = async () => {
    try {
      if (isEdit && staff) {
        await updateMutation.mutateAsync({
          id: staff.id,
          data: {
            first_name: firstName || undefined,
            last_name: lastName || undefined,
            phone: phone || null,
            restrict_to_assigned_locations: restrictToAssignedLocations,
            manager_notification_categories: notificationCategories as ManagerNotificationCategoriesEnum[],
          },
        })
        if (restrictToAssignedLocations) {
          await setHotelAccessMutation.mutateAsync({ id: staff.id, data: { hotel_ids: hotelIds } })
          await setUnitAccessMutation.mutateAsync({ id: staff.id, data: { unit_ids: unitIds } })
        }
        notifications.show({ color: 'green', message: t('staff.form.updatedMessage') })
      } else {
        await createMutation.mutateAsync({ data: { username, email, password } })
        notifications.show({ color: 'green', message: t('staff.form.createdMessage') })
      }
      onSuccess?.()
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={isEdit ? t('staff.form.titleEdit') : t('staff.form.titleCreate')}
      size="md"
    >
      <Stack gap="sm">
        {!isEdit ? (
          <>
            <TextInput
              label={t('staff.form.usernameLabel')}
              value={username}
              onChange={(event) => setUsername(event.currentTarget.value)}
              required
            />
            <TextInput
              label={t('staff.form.emailLabel')}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
            />
            <PasswordInput
              label={t('staff.form.passwordLabel')}
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              required
            />
          </>
        ) : (
          <>
            <Group grow>
              <TextInput
                label={t('staff.form.firstNameLabel')}
                value={firstName}
                onChange={(event) => setFirstName(event.currentTarget.value)}
              />
              <TextInput
                label={t('staff.form.lastNameLabel')}
                value={lastName}
                onChange={(event) => setLastName(event.currentTarget.value)}
              />
            </Group>
            <PhoneInput label={t('staff.form.phoneLabel')} value={phone} onChange={setPhone} />

            <Text fw={500} size="sm" mt="xs">
              {t('staff.form.notificationsLabel')}
            </Text>
            <Checkbox.Group
              value={notificationCategories}
              onChange={setNotificationCategories}
            >
              <Group gap="md">
                {NOTIFICATION_CATEGORY_OPTIONS.map((category) => (
                  <Checkbox key={category} value={category} label={t(`staff.form.notificationCategory.${category}`)} />
                ))}
              </Group>
            </Checkbox.Group>

            <Switch
              mt="xs"
              label={t('staff.form.restrictToAssignedLocationsLabel')}
              description={t('staff.form.restrictToAssignedLocationsHint')}
              checked={restrictToAssignedLocations}
              onChange={(event) => setRestrictToAssignedLocations(event.currentTarget.checked)}
            />

            {restrictToAssignedLocations && (
              <StaffAccessSection
                hotelIds={hotelIds}
                onHotelIdsChange={setHotelIds}
                unitIds={unitIds}
                onUnitIdsChange={setUnitIds}
              />
            )}
          </>
        )}

        <Group justify="flex-end" mt="sm">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit} loading={isSubmitting}>
            {isEdit ? t('common.save') : t('common.create')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
