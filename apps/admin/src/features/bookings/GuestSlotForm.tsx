import { ActionIcon, Button, Group, Stack, Switch, Text, Tooltip } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { DocumentTypeEnum, type Guest } from '@innos/api'
import { IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { GuestFormFields } from '../guests/GuestFormFields'
import { useV1GuestsCreate, useV1GuestsPartialUpdate } from '@innos/api'
import { useAddGuest, useRemoveGuest, useSetMainGuest } from './api'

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
  // Whether this slot is the booking's contact guest (BookingGuest.is_main)
  // — only ever true for adults with an existingBookingGuestId. Drives
  // whether email/phone are required here and whether the "Контактный
  // гость" switch is checked.
  isMain?: boolean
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
  isMain = false,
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

  const createGuestMutation = useV1GuestsCreate()
  const updateGuestMutation = useV1GuestsPartialUpdate()
  const addGuestMutation = useAddGuest(bookingId)
  const removeGuestMutation = useRemoveGuest(bookingId)
  const setMainGuestMutation = useSetMainGuest(bookingId)

  // Email/phone are only mandatory for the booking's contact guest
  // (backend: BookingGuest.clean()) — everyone else may leave them blank,
  // and children don't have these fields at all.
  const contactRequired = !isChild && isMain
  const isValid = Boolean(firstName.trim() && lastName.trim() && (!contactRequired || (email.trim() && phone.trim())))
  const canBecomeMain = !isChild && existingBookingGuestId != null
  // Deliberately reads the last-SAVED guest record, not the live form
  // state — set_main_guest checks the DB row (backend: BookingViewSet.
  // set_main_guest), so an unsaved edit here shouldn't make the switch look
  // enabled when the actual guest still lacks contact info server-side.
  const hasContactInfo = Boolean(existingGuest?.email?.trim() && existingGuest?.phone?.trim())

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
      onSaved()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleSetMain = async () => {
    if (isMain || !existingBookingGuestId) return
    try {
      await setMainGuestMutation.mutateAsync(existingBookingGuestId)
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
      <Group justify="space-between" wrap="nowrap">
        {isChild ? (
          <Text size="xs" c="dimmed">
            {t('bookings.guestData.childAgeLabel', { age: childAge })}
          </Text>
        ) : (
          <Tooltip
            label={t('bookings.guestData.mainGuestNeedsContactTooltip')}
            disabled={isMain || !canBecomeMain || hasContactInfo}
          >
            <div>
              <Switch
                size="xs"
                label={t('bookings.guestData.mainGuestLabel')}
                checked={isMain}
                // Deliberately NOT disabled when already main — Mantine renders
                // a disabled Switch in muted grey regardless of checked state,
                // which made it impossible to visually tell who the current
                // contact guest was. Left enabled here (clicking it is a no-op,
                // see handleSetMain's isMain guard) so it keeps its normal "on"
                // color instead.
                disabled={!isMain && (!canBecomeMain || !hasContactInfo || setMainGuestMutation.isPending)}
                onChange={handleSetMain}
              />
            </div>
          </Tooltip>
        )}
        {onDelete && (
          <ActionIcon size="xs" variant="subtle" color="red" onClick={handleDelete} aria-label={t('common.delete')}>
            <IconTrash size={12} />
          </ActionIcon>
        )}
      </Group>
      <GuestFormFields
        lastName={lastName}
        setLastName={setLastName}
        firstName={firstName}
        setFirstName={setFirstName}
        middleName={middleName}
        setMiddleName={setMiddleName}
        email={email}
        setEmail={setEmail}
        phone={phone}
        setPhone={setPhone}
        dateOfBirth={dateOfBirth}
        setDateOfBirth={setDateOfBirth}
        gender={gender}
        setGender={setGender}
        citizenship={citizenship}
        setCitizenship={setCitizenship}
        documentType={documentType}
        setDocumentType={setDocumentType}
        documentTypeOptions={documentTypeOptions}
        documentNumber={documentNumber}
        setDocumentNumber={setDocumentNumber}
        documentIssueDate={documentIssueDate}
        setDocumentIssueDate={setDocumentIssueDate}
        hideContact={isChild}
        contactRequired={contactRequired}
      />
      <Group justify="flex-end">
        <Button size="xs" onClick={handleSubmit} disabled={!isValid} loading={isPending}>
          {t('common.save')}
        </Button>
      </Group>
    </Stack>
  )
}
