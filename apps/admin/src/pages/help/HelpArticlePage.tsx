import { Anchor, Container, Divider, Group, Text, Typography } from '@mantine/core'
import { IconArrowLeft, IconArrowRight } from '@tabler/icons-react'
import { useEffect, useMemo } from 'react'
import ReactMarkdown from 'react-markdown'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { getArticle } from '../../features/help/content/loadArticles'
import { getOrderedArticles } from '../../features/help/content/registry'
import remarkGfm from 'remark-gfm'

export function HelpArticlePage() {
  const { slug = '' } = useParams()
  const { t, i18n } = useTranslation()
  const article = getArticle(i18n.language, slug)

  // React Router doesn't reset scroll on navigation — without this, clicking
  // a prev/next link from the bottom of a long article opens the next one
  // already scrolled down instead of at its top.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [slug])

  const { prevMeta, nextMeta } = useMemo(() => {
    const ordered = getOrderedArticles()
    const index = ordered.findIndex((item) => item.slug === slug)
    return {
      prevMeta: index > 0 ? ordered[index - 1] : undefined,
      nextMeta: index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : undefined,
    }
  }, [slug])

  const prevArticle = prevMeta ? getArticle(i18n.language, prevMeta.slug) : undefined
  const nextArticle = nextMeta ? getArticle(i18n.language, nextMeta.slug) : undefined

  const prevNextNav = (prevMeta || nextMeta) && (
    <Group justify="space-between" wrap="nowrap" align="flex-start">
      {prevMeta ? (
        <Anchor component={Link} to={`/admin/help/${prevMeta.slug}`} style={{ maxWidth: '48%' }}>
          <Group gap={4} wrap="nowrap">
            <IconArrowLeft size={14} style={{ flexShrink: 0 }} />
            <Text size="sm">{prevArticle?.title ?? prevMeta.slug}</Text>
          </Group>
        </Anchor>
      ) : (
        <span />
      )}
      {nextMeta ? (
        <Anchor component={Link} to={`/admin/help/${nextMeta.slug}`} style={{ maxWidth: '48%', textAlign: 'right' }}>
          <Group gap={4} wrap="nowrap" justify="flex-end">
            <Text size="sm">{nextArticle?.title ?? nextMeta.slug}</Text>
            <IconArrowRight size={14} style={{ flexShrink: 0 }} />
          </Group>
        </Anchor>
      ) : (
        <span />
      )}
    </Group>
  )

  return (
    <Container size="md" py="xl">
      <Anchor component={Link} to="/admin/help" size="sm" mb="lg" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
        <IconArrowLeft size={14} />
        {t('help.center.backButton')}
      </Anchor>

      {prevNextNav && (
        <>
          {prevNextNav}
          <Divider my="lg" />
        </>
      )}

      {article ? (
        <Typography>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{article.body}</ReactMarkdown>
        </Typography>
      ) : (
        <Text c="dimmed" mt="md">
          {t('help.center.noResults')}
        </Text>
      )}

      {prevNextNav && (
        <>
          <Divider my="xl" />
          {prevNextNav}
        </>
      )}
    </Container>
  )
}
