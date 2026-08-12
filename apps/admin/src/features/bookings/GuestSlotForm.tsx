import { ActionIcon, Button, Group, Select, Stack, Text, TextInput } from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { GenderEnum, DocumentTypeEnum, type Guest } from '@innos/api'
import { IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { PhoneInput } from '../../shared/ui/PhoneInput'
import { useV1GuestsCreate, useV1GuestsPartialUpdate } from '@innos/api'
import { useAddGuest, useRemoveGuest } from './api'

interface GuestSlotFormProps {
  bookingId: number
  isChild: boolean
  childAge?: number
  // Present when this slot already has a linked Guest profile — submits go
  // through PATCH instead of create+attach.
  existingGuest?: Guest
  // Present when a BookingGuest row already exists for this slot even without
  // a profile yet (age-only child) — filling it in swaps the row via
  // remove_guest + add_guest, since there's no "attach guest to existing
  // booking_guest row" endpoint.
  existingBookingGuestId?: number
  // Present (and only then) when this row can be deleted outright — the main
  // guest can't be removed (backend rejects it), and not-yet-created blank
  // slots have nothing to delete.
  onDelete?: () => void
  onSaved: () => void
}

const ADULT_DOCUMENT_TYPES = Object.values(DocumentTypeEnum).filter((v) => v !== 'birth_certificate')

export function GuestSlotForm({
  bookingId,
  isChild,
  childAge,
  existingGuest,
  existingBookingGuestId,
  onDelete,
  onSaved,
}: GuestSlotFormProps) {
  const { t } = useTranslation()
  const [firstName, setFirstName] = useState(existingGuest?.first_name ?? '')
  const [lastName, setLastName] = useState(existingGuest?.last_name ?? '')
  const [middleName, setMiddleName] = useState(existingGuest?.middle_name ?? '')
  const [email, setEmail] = useState(existingGuest?.email ?? '')
  const [phone, setPhone] = useState(existingGuest?.phone ?? '')
  const [dateOfBirth, setDateOfBirth] = useState<string | null>(existingGuest?.date_of_birth ?? null)
  const [gender, setGender] = useState<string | null>(existingGuest?.gender ?? null)
  const [citizenship, setCitizenship] = useState(existingGuest?.citizenship ?? '')
  const [documentType, setDocumentType] = useState<string | null>(
    existingGuest?.document_type ?? (isChild ? 'birth_certificate' : null),
  )
  const [documentNumber, setDocumentNumber] = useState(existingGuest?.document_number ?? '')
  const [documentIssueDate, setDocumentIssueDate] = useState<string | null>(existingGuest?.document_issue_date ?? null)
  const [saved, setSaved] = useState(false)

  const createGuestMutation = useV1GuestsCreate()
  const updateGuestMutation = useV1GuestsPartialUpdate()
  const addGuestMutation = useAddGuest(bookingId)
  const removeGuestMutation = useRemoveGuest(bookingId)

  const isValid = firstName.trim() && lastName.trim() && email.trim() && phone.trim()

  const guestPayload = {
    first_name: firstName.trim(),
    last_name: lastName.trim(),
    middle_name: middleName.trim() || undefined,
    email: email.trim(),
    phone: phone.trim(),
    date_of_birth: dateOfBirth || undefined,
    gender: (gender as 'male' | 'female' | null) || undefined,
    citizenship: citizenship.trim() || undefined,
    document_type: (documentType as (typeof DocumentTypeEnum)[keyof typeof DocumentTypeEnum] | null) || undefined,
    document_number: documentNumber.trim() || undefined,
    document_issue_date: documentIssueDate || undefined,
  }

  const handleSubmit = async () => {
    if (!isValid) return
    try {
      if (existingGuest) {
        await updateGuestMutation.mutateAsync({ id: existingGuest.id, data: guestPayload })
      } else {
        const guest = await createGuestMutation.mutateAsync({ data: guestPayload })
        if (existingBookingGuestId != null) {
          await removeGuestMutation.mutateAsync(existingBookingGuestId)
        }
        await addGuestMutation.mutateAsync(
          isChild ? { guest_id: guest.id, child_age: childAge } : { guest_id: guest.id },
        )
      }
      notifications.show({ color: 'green', message: t('bookings.guestData.savedMessage') })
      setSaved(true)
      onSaved()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const isPending =
    createGuestMutation.isPending ||
    updateGuestMutation.isPending ||
    addGuestMutation.isPending ||
    removeGuestMutation.isPending

  const documentTypeOptions = (isChild ? Object.values(DocumentTypeEnum) : ADULT_DOCUMENT_TYPES).map((value) => ({
    value,
    label: t(`bookings.guestData.documentType.${value}`),
  }))

  const handleDelete = () => {
    // Nothing filled in yet — an empty form has no real data to lose, so
    // skip the "are you sure" step entirely.
    if (!existingGuest) {
      onDelete?.()
      return
    }
    modals.openConfirmModal({
      title: t('bookings.guestData.deleteGuestTitle'),
      children: <Text size="sm">{t('bookings.guestData.deleteGuestBody')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: onDelete,
    })
  }

  return (
    <Stack gap="xs" p="sm" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 6 }}>
      {(isChild || onDelete) && (
        <Group justify="space-between" wrap="nowrap">
          <Text size="xs" c="dimmed">
            {isChild ? t('bookings.guestData.childAgeLabel', { age: childAge }) : ''}
          </Text>
          {onDelete && (
            <ActionIcon size="xs" variant="subtle" color="red" onClick={handleDelete} aria-label={t('common.delete')}>
              <IconTrash size={12} />
            </ActionIcon>
          )}
        </Group>
      )}
      <Group grow>
        <TextInput
          label={t('bookings.guestData.lastNameLabel')}
          value={lastName}
          onChange={(e) => setLastName(e.currentTarget.value)}
          required
        />
        <TextInput
          label={t('bookings.guestData.firstNameLabel')}
          value={firstName}
          onChange={(e) => setFirstName(e.currentTarget.value)}
          required
        />
        <TextInput
          label={t('bookings.guestData.middleNameLabel')}
          value={middleName}
          onChange={(e) => setMiddleName(e.currentTarget.value)}
        />
      </Group>
      <Group grow>
        <TextInput
          label={t('bookings.guestData.emailLabel')}
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          required
        />
        <PhoneInput label={t('bookings.guestData.phoneLabel')} value={phone} onChange={setPhone} required />
      </Group>
      <Group grow>
        <DateInput
          label={t('bookings.guestData.dateOfBirthLabel')}
          value={dateOfBirth}
          onChange={setDateOfBirth}
          maxDate={new Date()}
          valueFormat="DD.MM.YYYY"
          clearable
        />
        <Select
          label={t('bookings.guestData.genderLabel')}
          data={[
            { value: GenderEnum.male, label: t('bookings.guestData.genderMale') },
            { value: GenderEnum.female, label: t('bookings.guestData.genderFemale') },
          ]}
          value={gender}
          onChange={setGender}
          clearable
        />
        <TextInput
          label={t('bookings.guestData.citizenshipLabel')}
          value={citizenship}
          onChange={(e) => setCitizenship(e.currentTarget.value)}
        />
      </Group>
      <Group grow>
        <Select
          label={t('bookings.guestData.documentTypeLabel')}
          data={documentTypeOptions}
          value={documentType}
          onChange={setDocumentType}
          clearable
        />
        <TextInput
          label={t('bookings.guestData.documentNumberLabel')}
          value={documentNumber}
          onChange={(e) => setDocumentNumber(e.currentTarget.value)}
        />
        <DateInput
          label={t('bookings.guestData.documentIssueDateLabel')}
          value={documentIssueDate}
          onChange={setDocumentIssueDate}
          maxDate={new Date()}
          valueFormat="DD.MM.YYYY"
          clearable
        />
      </Group>
      <Group justify="flex-end">
        <Button size="xs" onClick={handleSubmit} disabled={!isValid} loading={isPending}>
          {saved ? t('common.save') + ' ✓' : t('common.save')}
        </Button>
      </Group>
    </Stack>
  )
}
