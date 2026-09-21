import { ActionIcon, Box, Button, Group, Popover, Select, Stack, Text, UnstyledButton } from '@mantine/core'
import { IconChevronDown, IconMinus, IconPlus, IconUsers, IconX } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { useWidgetPortalTarget } from './PortalTargetContext'

const MAX_CHILD_AGE = 17
const MAX_CHILDREN = 6
const MAX_ADULTS = 10

function formatChildAge(age: number, t: TFunction): string {
  return age === 0 ? t('widgets.preview.ageUnderOne') : t('widgets.preview.ageYears', { count: age })
}

interface WidgetGuestsPickerProps {
  adults: number
  onAdultsChange: (value: number) => void
  childAges: number[]
  onChildAgesChange: (ages: number[]) => void
  /** Радиус скругления содержащей виджет оболочки — поле-триггер вписывается в него, содержимое всплывающего окна — никогда. */
  triggerRadius?: number
  /** Задаваемый владельцем цвет лейбла (theme.container.text_color) — undefined оставляет значение по умолчанию. */
  labelColor?: string
}

export function WidgetGuestsPicker({
  adults,
  onAdultsChange,
  childAges,
  onChildAgesChange,
  triggerRadius = 4,
  labelColor,
}: WidgetGuestsPickerProps) {
  const { t } = useTranslation()
  const portalTarget = useWidgetPortalTarget()

  const childAgeOptions = Array.from({ length: MAX_CHILD_AGE + 1 }, (_, age) => ({
    value: String(age),
    label: formatChildAge(age, t),
  }))

  const addChild = () => {
    if (childAges.length >= MAX_CHILDREN) return
    onChildAgesChange([...childAges, 0])
  }

  const removeChild = (index: number) => {
    onChildAgesChange(childAges.filter((_, i) => i !== index))
  }

  const setChildAge = (index: number, age: number) => {
    onChildAgesChange(childAges.map((value, i) => (i === index ? age : value)))
  }

  const summary = [
    t('widgets.preview.adultsCount', { count: adults }),
    childAges.length > 0 ? t('widgets.preview.childrenCount', { count: childAges.length }) : null,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <Popover width={280} position="bottom-start" withArrow shadow="md" portalProps={{ target: portalTarget }}>
      <Popover.Target>
        <Box>
          <Text size="sm" fw={500} mb={4} style={labelColor != null ? { color: labelColor } : undefined}>
            {t('widgets.preview.guestsLabel')}
          </Text>
          <UnstyledButton
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              border: '1px solid var(--mantine-color-gray-4)',
              borderRadius: triggerRadius,
              padding: '8px 12px',
              // Задан явно, совпадает с собственным непрозрачным фоном инпута поля даты —
              // без этого прозрачная UnstyledButton пропускала бы настраиваемый
              // background_color контейнера виджета, из-за чего это поле визуально
              // "наследовало" бы цвет, чего поле даты никогда не делает.
              backgroundColor: 'var(--mantine-color-body)',
            }}
          >
            <Group gap={8} wrap="nowrap">
              <IconUsers size={16} color="var(--mantine-color-dimmed)" />
              <Text size="sm">{summary}</Text>
            </Group>
            <IconChevronDown size={14} />
          </UnstyledButton>
        </Box>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm">
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm">{t('widgets.preview.adultsLabel')}</Text>
            <Group gap="xs" wrap="nowrap">
              <ActionIcon
                variant="default"
                disabled={adults <= 1}
                onClick={() => onAdultsChange(Math.max(1, adults - 1))}
              >
                <IconMinus size={14} />
              </ActionIcon>
              <Text size="sm" w={20} ta="center">
                {adults}
              </Text>
              <ActionIcon
                variant="default"
                disabled={adults >= MAX_ADULTS}
                onClick={() => onAdultsChange(Math.min(MAX_ADULTS, adults + 1))}
              >
                <IconPlus size={14} />
              </ActionIcon>
            </Group>
          </Group>

          <Button
            size="xs"
            variant="subtle"
            leftSection={<IconPlus size={14} />}
            onClick={addChild}
            disabled={childAges.length >= MAX_CHILDREN}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('widgets.preview.addChildButton')}
          </Button>

          {childAges.map((age, index) => (
            <Group key={index} gap="xs" wrap="nowrap">
              <Select
                data={childAgeOptions}
                value={String(age)}
                onChange={(value) => setChildAge(index, Number(value ?? 0))}
                allowDeselect={false}
                comboboxProps={{ portalProps: { target: portalTarget } }}
                style={{ flex: 1 }}
              />
              <ActionIcon color="red" variant="subtle" onClick={() => removeChild(index)}>
                <IconX size={16} />
              </ActionIcon>
            </Group>
          ))}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  )
}
