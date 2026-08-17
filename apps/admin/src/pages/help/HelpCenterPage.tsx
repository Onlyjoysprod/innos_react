import { Badge, Card, Container, Grid, Stack, Text, TextInput, Title } from '@mantine/core'
import { IconSearch } from '@tabler/icons-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { getArticle } from '../../features/help/content/loadArticles'
import { getOrderedArticles } from '../../features/help/content/registry'
import { createHelpSearchIndex } from '../../features/help/search'

export function HelpCenterPage() {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const lang = i18n.language

  const searchResults = useMemo(() => {
    const trimmed = query.trim()
    if (!trimmed) return null
    return createHelpSearchIndex(lang)
      .search(trimmed)
      .map((result) => result.item)
  }, [query, lang])

  // Flat, numbered list across the whole knowledge base — no section heading
  // above the grid, since each card already carries its own number and
  // title (a heading repeating the same text right above it was redundant).
  const articles = useMemo(
    () =>
      getOrderedArticles().map((article, index) => ({
        ...article,
        number: index + 1,
        title: getArticle(lang, article.slug)?.title ?? article.slug,
      })),
    [lang],
  )

  return (
    <Container size="md" py="xl">
      <Title order={2} mb="md">
        {t('help.center.title')}
      </Title>
      <TextInput
        leftSection={<IconSearch size={16} />}
        placeholder={t('help.center.searchPlaceholder')}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        mb="xl"
        size="md"
      />

      {searchResults ? (
        searchResults.length === 0 ? (
          <Text c="dimmed">{t('help.center.noResults')}</Text>
        ) : (
          <Stack gap="xs">
            {searchResults.map((article) => (
              <Card
                key={article.slug}
                withBorder
                padding="sm"
                component={Link}
                to={`/admin/help/${article.slug}`}
                style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
              >
                <Text fw={500}>{article.title}</Text>
                <Badge variant="light" size="sm" mt={4}>
                  {t(`help.sections.${article.sectionId}`)}
                </Badge>
              </Card>
            ))}
          </Stack>
        )
      ) : (
        <Grid>
          {articles.map((article) => (
            <Grid.Col key={article.slug} span={{ base: 12, sm: 6 }}>
              <Card
                withBorder
                padding="md"
                component={Link}
                to={`/admin/help/${article.slug}`}
                style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
              >
                <Text fw={500}>
                  {article.number}. {article.title}
                </Text>
              </Card>
            </Grid.Col>
          ))}
        </Grid>
      )}
    </Container>
  )
}
