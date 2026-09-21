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
  // Присутствует, когда у этого слота уже есть привязанный профиль Guest —
  // отправка идёт через PATCH вместо create+attach.
  existingGuest?: Guest
  // Присутствует, когда строка BookingGuest для этого слота уже существует
  // даже без профиля пока (ребёнок только с возрастом) — заполнение
  // подменяет строку через remove_guest + add_guest, поскольку нет
  // эндпоинта "привязать гостя к существующей строке booking_guest".
  existingBookingGuestId?: number
  // Является ли этот слот контактным гостем брони (BookingGuest.is_main) —
  // истинно только для взрослых с existingBookingGuestId. Определяет,
  // обязательны ли здесь email/phone, и включён ли переключатель
  // "Контактный гость".
  isMain?: boolean
  // Присутствует (и только тогда), когда эту строку можно полностью
  // удалить — главного гостя удалить нельзя (backend отклоняет), а у ещё не
  // созданных пустых слотов нечего удалять.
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

  // Email/phone обязательны только для контактного гостя брони (backend:
  // BookingGuest.clean()) — все остальные могут оставить их пустыми, а у
  // детей этих полей вообще нет.
  const contactRequired = !isChild && isMain
  const isValid = Boolean(firstName.trim() && lastName.trim() && (!contactRequired || (email.trim() && phone.trim())))
  const canBecomeMain = !isChild && existingBookingGuestId != null
  // Намеренно читает последнюю СОХРАНЁННУЮ запись гостя, а не живое
  // состояние формы — set_main_guest проверяет строку в БД (backend:
  // BookingViewSet.set_main_guest), поэтому несохранённое изменение здесь
  // не должно делать переключатель выглядящим включаемым, когда у
  // реального гостя на сервере всё ещё нет контактной информации.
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
    // Пока ничего не заполнено — у пустой формы нет реальных данных,
    // которые можно потерять, поэтому шаг "вы уверены" полностью
    // пропускается.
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
                // Намеренно НЕ disabled, когда уже main — Mantine рендерит
                // отключённый Switch приглушённым серым независимо от
                // состояния checked, из-за чего было невозможно визуально
                // понять, кто сейчас контактный гость. Здесь оставлено
                // включённым (клик по нему — no-op, см. проверку isMain в
                // handleSetMain), чтобы вместо этого сохранялся обычный цвет
                // "вкл".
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
