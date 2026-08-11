import {
  Anchor,
  Badge,
  Box,
  Button,
  Container,
  Divider,
  Flex,
  Group,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core'
import {
  IconBuildingSkyscraper,
  IconCalendarEvent,
  IconCreditCard,
  IconPuzzle,
  IconTag,
  IconUsers,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuthStore } from '../features/auth/store'
import { FadeInSection } from '../features/landing/FadeInSection'
import { LandingPricingCard } from '../features/landing/LandingPricingCard'
import { groupTariffsByPlan } from '../features/tariffs/groupTariffsByPlan'
import { useTariffsList } from '../features/tariffs/api'

const FEATURE_ICONS = [
  IconCalendarEvent,
  IconBuildingSkyscraper,
  IconPuzzle,
  IconCreditCard,
  IconUsers,
  IconTag,
] as const

function Header() {
  const { t } = useTranslation()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  return (
    <Box
      component="header"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        backdropFilter: 'blur(10px)',
        backgroundColor: 'rgba(10, 14, 26, 0.75)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
      }}
    >
      <Container size="lg" py="md">
        <Group justify="space-between">
          <UnstyledButton component={Link} to="/">
            <Title order={3} c="white">
              inn
              <Text component="span" fw={700} c="accent.4" inherit>
                OS
              </Text>
            </Title>
          </UnstyledButton>

          <Group gap="sm">
            {isAuthenticated ? (
              <Button
                component={Link}
                to="/admin"
                radius="xl"
                variant="gradient"
                gradient={{ from: 'accent.6', to: 'blue.7' }}
                className="landing-hover-lift"
              >
                {t('landing.header.dashboardButton')}
              </Button>
            ) : (
              <>
                <Button component={Link} to="/login" radius="xl" variant="subtle" c="white" className="landing-hover-lift">
                  {t('landing.header.loginButton')}
                </Button>
                <Button
                  component={Link}
                  to="/register"
                  radius="xl"
                  variant="gradient"
                  gradient={{ from: 'accent.6', to: 'blue.7' }}
                  className="landing-hover-lift"
                >
                  {t('landing.header.registerButton')}
                </Button>
              </>
            )}
          </Group>
        </Group>
      </Container>
    </Box>
  )
}

function Hero() {
  const { t } = useTranslation()

  return (
    <Box
      style={{
        background:
          'radial-gradient(circle at 20% 20%, rgba(0, 206, 209, 0.25), transparent 45%), radial-gradient(circle at 80% 0%, rgba(51, 102, 255, 0.25), transparent 40%), linear-gradient(180deg, #0a0e1a 0%, #0d1326 100%)',
        color: 'white',
      }}
    >
      <Container size="lg" py={100}>
        <FadeInSection>
        <Stack align="center" gap="lg" maw={720} mx="auto" ta="center">
          <Badge size="lg" radius="xl" variant="light" color="accent">
            {t('landing.hero.eyebrow')}
          </Badge>
          <Title order={1} fz={{ base: 34, sm: 48 }} lh={1.15}>
            {t('landing.hero.title')}
          </Title>
          <Text size="lg" opacity={0.75}>
            {t('landing.hero.subtitle')}
          </Text>
          <Flex direction={{ base: 'column', xs: 'row' }} gap="md" mt="sm" w={{ base: '100%', xs: 'auto' }}>
            <Button
              component={Link}
              to="/register"
              size="lg"
              radius="xl"
              variant="gradient"
              gradient={{ from: 'accent.5', to: 'blue.6', deg: 120 }}
              w={{ base: '100%', xs: 'auto' }}
              className="landing-hover-lift"
            >
              {t('landing.hero.primaryCta')}
            </Button>
            <Button
              component="a"
              href="#pricing"
              size="lg"
              radius="xl"
              variant="default"
              c="white"
              bg="rgba(255,255,255,0.06)"
              w={{ base: '100%', xs: 'auto' }}
              className="landing-hover-lift"
            >
              {t('landing.hero.secondaryCta')}
            </Button>
          </Flex>
        </Stack>
        </FadeInSection>
      </Container>
    </Box>
  )
}

function Features() {
  const { t } = useTranslation()
  const items = t('landing.features.items', { returnObjects: true }) as Array<{
    title: string
    description: string
  }>

  return (
    <Container size="lg" py={80}>
      <FadeInSection>
        <Stack align="center" gap={4} ta="center" mb="xl">
          <Title order={2}>{t('landing.features.title')}</Title>
          <Text c="dimmed">{t('landing.features.subtitle')}</Text>
        </Stack>
      </FadeInSection>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="xl">
        {items.map((item, index) => {
          const Icon = FEATURE_ICONS[index % FEATURE_ICONS.length]
          return (
            <FadeInSection key={item.title} delayMs={(index % 3) * 100}>
              <Stack gap="xs" className="landing-feature-item">
                <ThemeIcon
                  size={44}
                  radius="md"
                  variant="gradient"
                  gradient={{ from: 'accent.6', to: 'blue.7' }}
                  className="landing-feature-icon"
                >
                  <Icon size={22} />
                </ThemeIcon>
                <Text fw={700}>{item.title}</Text>
                <Text size="sm" c="dimmed">
                  {item.description}
                </Text>
              </Stack>
            </FadeInSection>
          )
        })}
      </SimpleGrid>
    </Container>
  )
}

function Pricing() {
  const { t } = useTranslation()
  const { data, isLoading, isError } = useTariffsList()
  const groups = groupTariffsByPlan(data?.results ?? [])

  return (
    <Box id="pricing" bg="gray.0" py={80}>
      <Container size="lg">
        <FadeInSection>
          <Stack align="center" gap={4} ta="center" mb="xl">
            <Title order={2}>{t('landing.pricing.title')}</Title>
            <Text c="dimmed">{t('landing.pricing.subtitle')}</Text>
          </Stack>
        </FadeInSection>

        {isLoading && (
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="xl">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} h={420} radius="lg" />
            ))}
          </SimpleGrid>
        )}

        {!isLoading && !isError && groups.length > 0 && (
          <SimpleGrid cols={{ base: 1, sm: 2, lg: Math.min(groups.length, 3) }} spacing="xl" py="md">
            {groups.map((group, index) => (
              <FadeInSection key={group.plan.id} delayMs={index * 100}>
                <LandingPricingCard group={group} highlighted={Boolean(group.plan.is_recommended)} />
              </FadeInSection>
            ))}
          </SimpleGrid>
        )}

        {!isLoading && (isError || groups.length === 0) && (
          <Text ta="center" c="dimmed">
            {t('landing.pricing.unavailable')}
          </Text>
        )}
      </Container>
    </Box>
  )
}

function CtaBanner() {
  const { t } = useTranslation()

  return (
    <Box
      style={{
        background: 'linear-gradient(120deg, var(--mantine-color-accent-7), var(--mantine-color-blue-8))',
        color: 'white',
      }}
      py={64}
    >
      <Container size="md">
        <FadeInSection>
          <Stack align="center" gap="md" ta="center">
            <Title order={2}>{t('landing.ctaBanner.title')}</Title>
            <Text opacity={0.85}>{t('landing.ctaBanner.subtitle')}</Text>
            <Button
              component={Link}
              to="/register"
              size="lg"
              radius="xl"
              variant="white"
              c="accent.7"
              w={{ base: '100%', xs: 'auto' }}
              className="landing-hover-lift"
            >
              {t('landing.ctaBanner.button')}
            </Button>
          </Stack>
        </FadeInSection>
      </Container>
    </Box>
  )
}

function Footer() {
  const { t } = useTranslation()

  return (
    <Box component="footer" bg="dark.8" py="xl">
      <Container size="lg">
        <Stack gap="sm">
          <Group justify="space-between" wrap="wrap">
            <UnstyledButton component={Link} to="/">
              <Title order={4} c="white">
                inn
                <Text component="span" fw={700} c="accent.4" inherit>
                  OS
                </Text>
              </Title>
            </UnstyledButton>
            <Group gap="lg">
              <Anchor
                component={Link}
                to="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                size="sm"
                c="gray.4"
              >
                {t('landing.footer.privacyPolicy')}
              </Anchor>
              <Anchor
                component={Link}
                to="/personal-data-consent"
                target="_blank"
                rel="noopener noreferrer"
                size="sm"
                c="gray.4"
              >
                {t('landing.footer.personalDataConsent')}
              </Anchor>
            </Group>
          </Group>
          <Divider color="dark.5" />
          <Text size="xs" c="gray.6">
            {t('landing.footer.copyright', { year: new Date().getFullYear() })}
          </Text>
        </Stack>
      </Container>
    </Box>
  )
}

export function LandingPage() {
  return (
    <Box>
      <Header />
      <Hero />
      <Features />
      <Pricing />
      <CtaBanner />
      <Footer />
    </Box>
  )
}
