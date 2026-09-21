import { Button, Group, Modal, Stack } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { DocumentTypeEnum, type Guest } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { GuestFormFields } from './GuestFormFields'
import { useCreateGuest, useUpdateGuest } from './api'

interface GuestFormModalProps {
  opened: boolean
  onClose: () => void
  guest?: Guest
}

const DOCUMENT_TYPE_OPTIONS = Object.values(DocumentTypeEnum)

export function GuestFormModal({ opened, onClose, guest }: GuestFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(guest)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [middleName, setMiddleName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState<string | null>(null)
  const [gender, setGender] = useState<string | null>(null)
  const [citizenship, setCitizenship] = useState('')
  const [documentType, setDocumentType] = useState<string | null>(null)
  const [documentNumber, setDocumentNumber] = useState('')
  const [documentIssueDate, setDocumentIssueDate] = useState<string | null>(null)

  useSyncEffect([opened, guest], () => {
    if (!opened) return
    setFirstName(guest?.first_name ?? '')
    setLastName(guest?.last_name ?? '')
    setMiddleName(guest?.middle_name ?? '')
    setEmail(guest?.email ?? '')
    setPhone(guest?.phone ?? '')
    setDateOfBirth(guest?.date_of_birth ?? null)
    setGender(guest?.gender ?? null)
    setCitizenship(guest?.citizenship ?? '')
    setDocumentType(guest?.document_type ?? null)
    setDocumentNumber(guest?.document_number ?? '')
    setDocumentIssueDate(guest?.document_issue_date ?? null)
  })

  const createMutation = useCreateGuest()
  const updateMutation = useUpdateGuest()
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  // email/phone обязательны только для гостя, который является контактным
  // (is_main) в какой-либо брони — backend проверяет это при сохранении
  // (GuestSerializer.validate()), поэтому эта общая для справочника форма
  // не пытается угадать это заранее.
  const isValid = firstName.trim() && lastName.trim()

  const handleSubmit = async () => {
    if (!isValid) return
    const data = {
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
    try {
      if (isEdit && guest) {
        await updateMutation.mutateAsync({ id: guest.id, data })
      } else {
        await createMutation.mutateAsync({ data })
      }
      notifications.show({
        color: 'green',
        message: t(isEdit ? 'guests.list.updatedMessage' : 'guests.list.createdMessage'),
      })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t(isEdit ? 'guests.list.editTitle' : 'guests.list.addTitle')}
      size="lg"
    >
      <Stack gap="sm">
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
          documentTypeOptions={DOCUMENT_TYPE_OPTIONS.map((value) => ({
            value,
            label: t(`bookings.guestData.documentType.${value}`),
          }))}
          documentNumber={documentNumber}
          setDocumentNumber={setDocumentNumber}
          documentIssueDate={documentIssueDate}
          setDocumentIssueDate={setDocumentIssueDate}
          contactRequired={false}
        />
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!isValid} loading={isSubmitting}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
