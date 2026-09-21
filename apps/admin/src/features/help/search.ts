import Fuse from 'fuse.js'
import { getArticlesForLang } from './content/loadArticles'
import { HELP_ARTICLES } from './content/registry'

export interface SearchableArticle {
  slug: string
  sectionId: string
  title: string
  body: string
  tags: string[]
}

export function getSearchableArticles(lang: string): SearchableArticle[] {
  const loadedBySlug = new Map(getArticlesForLang(lang).map((article) => [article.slug, article]))
  const isRu = lang === 'ru'

  return HELP_ARTICLES.map((meta) => {
    const loaded = loadedBySlug.get(meta.slug)
    return {
      slug: meta.slug,
      sectionId: meta.sectionId,
      title: loaded?.title ?? meta.slug,
      body: loaded?.body ?? '',
      tags: isRu ? meta.tags.ru : meta.tags.en,
    }
  })
}

// Взвешивание title > синонимы-теги > полный текст — приближение к «поиску
// по смыслу» через вручную подобранные синонимы вместо настоящего embeddings API.
export function createHelpSearchIndex(lang: string) {
  return new Fuse(getSearchableArticles(lang), {
    keys: [
      { name: 'title', weight: 0.5 },
      { name: 'tags', weight: 0.3 },
      { name: 'body', weight: 0.2 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
  })
}
