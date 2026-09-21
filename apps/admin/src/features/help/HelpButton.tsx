import { ActionIcon, Menu } from '@mantine/core'
import { IconBook2, IconHelpCircle } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

// Пока один пункт («База знаний») — добавляйте новые объекты сюда (например,
// ссылку на поддержку), а не меняйте структуру компонента.
const HELP_LINKS = [{ icon: <IconBook2 size={16} />, labelKey: 'help.popover.knowledgeBase', to: '/admin/help' }]

export function HelpButton() {
  const { t } = useTranslation()
  const [opened, setOpened] = useState(false)

  return (
    <Menu position="top-start" shadow="md" width={220} opened={opened} onChange={setOpened}>
      <Menu.Target>
        <ActionIcon
          variant="filled"
          color="accent"
          radius="xl"
          size={54}
          aria-label={t('help.buttonAriaLabel')}
          onClick={() => setOpened((value) => !value)}
          style={{
            position: 'fixed',
            left: 20,
            bottom: 20,
            zIndex: 150,
            boxShadow: 'var(--mantine-shadow-md)',
          }}
        >
          <IconHelpCircle size={28} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t('help.popover.title')}</Menu.Label>
        {HELP_LINKS.map((link) => (
          // Настоящий <a> (а не onClick+navigate), чтобы ctrl/cmd/средний клик и
          // «открыть в новой вкладке» работали так, как пользователь ожидает от ссылки.
          <Menu.Item
            key={link.to}
            component={Link}
            to={link.to}
            leftSection={link.icon}
            onClick={() => setOpened(false)}
          >
            {t(link.labelKey)}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}
