import { Group, Select, TextInput } from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { useMediaQuery } from '@mantine/hooks'
import { GenderEnum } from '@innos/api'
import { useTranslation } from 'react-i18next'
import { PhoneInput } from '../../shared/ui/PhoneInput'

interface DocumentTypeOption {
  value: string
  label: string
}

interface GuestFormFieldsProps {
  lastName: string
  setLastName: (value: string) => void
  firstName: string
  setFirstName: (value: string) => void
  middleName: string
  setMiddleName: (value: string) => void
  email: string
  setEmail: (value: string) => void
  phone: string
  setPhone: (value: string) => void
  dateOfBirth: string | null
  setDateOfBirth: (value: string | null) => void
  gender: string | null
  setGender: (value: string | null) => void
  citizenship: string
  setCitizenship: (value: string) => void
  documentType: string | null
  setDocumentType: (value: string | null) => void
  documentTypeOptions: DocumentTypeOption[]
  documentNumber: string
  setDocumentNumber: (value: string) => void
  documentIssueDate: string | null
  setDocumentIssueDate: (value: string | null) => void
  // У детей вообще нет контактных полей (backend: Guest.email/phone важны
  // только для контактного гостя брони, а ребёнок не может быть
  // контактным — BookingGuest.clean()) — email+phone скрываются полностью,
  // а не просто становятся необязательными.
  hideContact?: boolean
  // Email/phone обязательны только для контактного (is_main) гостя брони
  // (backend: BookingGuest.clean()) — все остальные могут оставить их
  // пустыми. По умолчанию true для вызовов вне флоу guest-data брони
  // (отдельный справочник гостей), где они остаются обязательными, как и раньше.
  contactRequired?: boolean
}

// Общий компонент для GuestSlotForm (флоу guest-data брони) и GuestFormModal
// (отдельный справочник гостей) — в обоих был продублирован один и тот же
// набор полей. Desktop сохраняет исходную группировку 3/2/3/3; mobile
// переключается на другую, явно заданную группировку (а не просто те же
// поля, втиснутые в более узкие колонки), поскольку 3 TextInput в одной
// строке на телефоне делают каждое поле слишком узким для использования.
export function GuestFormFields({
  lastName,
  setLastName,
  firstName,
  setFirstName,
  middleName,
  setMiddleName,
  email,
  setEmail,
  phone,
  setPhone,
  dateOfBirth,
  setDateOfBirth,
  gender,
  setGender,
  citizenship,
  setCitizenship,
  documentType,
  setDocumentType,
  documentTypeOptions,
  documentNumber,
  setDocumentNumber,
  documentIssueDate,
  setDocumentIssueDate,
  hideContact = false,
  contactRequired = true,
}: GuestFormFieldsProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 48em)')

  const lastNameField = (
    <TextInput
      label={t('bookings.guestData.lastNameLabel')}
      value={lastName}
      onChange={(e) => setLastName(e.currentTarget.value)}
      required
    />
  )
  const firstNameField = (
    <TextInput
      label={t('bookings.guestData.firstNameLabel')}
      value={firstName}
      onChange={(e) => setFirstName(e.currentTarget.value)}
      required
    />
  )
  const middleNameField = (
    <TextInput
      label={t('bookings.guestData.middleNameLabel')}
      value={middleName}
      onChange={(e) => setMiddleName(e.currentTarget.value)}
    />
  )
  const emailField = (
    <TextInput
      label={t('bookings.guestData.emailLabel')}
      value={email}
      onChange={(e) => setEmail(e.currentTarget.value)}
      required={contactRequired}
    />
  )
  const phoneField = (
    <PhoneInput label={t('bookings.guestData.phoneLabel')} value={phone} onChange={setPhone} required={contactRequired} />
  )
  const dateOfBirthField = (
    <DateInput
      label={t('bookings.guestData.dateOfBirthLabel')}
      value={dateOfBirth}
      onChange={setDateOfBirth}
      maxDate={new Date()}
      valueFormat="DD.MM.YYYY"
      clearable
    />
  )
  const genderField = (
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
  )
  const citizenshipField = (
    <TextInput
      label={t('bookings.guestData.citizenshipLabel')}
      value={citizenship}
      onChange={(e) => setCitizenship(e.currentTarget.value)}
    />
  )
  const documentTypeField = (
    <Select
      label={t('bookings.guestData.documentTypeLabel')}
      data={documentTypeOptions}
      value={documentType}
      onChange={setDocumentType}
      clearable
    />
  )
  const documentNumberField = (
    <TextInput
      label={t('bookings.guestData.documentNumberLabel')}
      value={documentNumber}
      onChange={(e) => setDocumentNumber(e.currentTarget.value)}
    />
  )
  const documentIssueDateField = (
    <DateInput
      label={t('bookings.guestData.documentIssueDateLabel')}
      value={documentIssueDate}
      onChange={setDocumentIssueDate}
      maxDate={new Date()}
      valueFormat="DD.MM.YYYY"
      clearable
    />
  )

  if (isMobile) {
    return (
      <>
        <Group grow>
          {lastNameField}
          {firstNameField}
        </Group>
        {hideContact ? (
          middleNameField
        ) : (
          <Group grow>
            {middleNameField}
            {emailField}
          </Group>
        )}
        {!hideContact && phoneField}
        <Group grow>
          {dateOfBirthField}
          {genderField}
        </Group>
        <Group grow>
          {citizenshipField}
          {documentTypeField}
        </Group>
        <Group grow>
          {documentNumberField}
          {documentIssueDateField}
        </Group>
      </>
    )
  }

  return (
    <>
      <Group grow>
        {lastNameField}
        {firstNameField}
        {middleNameField}
      </Group>
      {!hideContact && (
        <Group grow>
          {emailField}
          {phoneField}
        </Group>
      )}
      <Group grow>
        {dateOfBirthField}
        {genderField}
        {citizenshipField}
      </Group>
      <Group grow>
        {documentTypeField}
        {documentNumberField}
        {documentIssueDateField}
      </Group>
    </>
  )
}
