import { Button, Group, Modal, Select, Stack, TextInput } from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { notifications } from '../../shared/notifications/notify'
import { GenderEnum, DocumentTypeEnum, type Guest } from '@innos/api'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { PhoneInput } from '../../shared/ui/PhoneInput'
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

  useEffect(() => {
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
  }, [opened, guest])

  const createMutation = useCreateGuest()
  const updateMutation = useUpdateGuest()
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const isValid = firstName.trim() && lastName.trim() && email.trim() && phone.trim()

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
            data={DOCUMENT_TYPE_OPTIONS.map((value) => ({ value, label: t(`bookings.guestData.documentType.${value}`) }))}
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
