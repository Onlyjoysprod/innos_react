export interface LoadedArticle {
  slug: string
  title: string
  body: string
}

type Lang = 'ru' | 'en'

// Vite собирает их на этапе сборки (query: '?raw') — не нужен runtime fetch,
// не нужен markdown-парсер, кроме простого regex "# Title" ниже.
const ruFiles = import.meta.glob('./ru/*.md', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>
const enFiles = import.meta.glob('./en/*.md', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

function extractTitle(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : ''
}

function slugFromPath(path: string): string {
  const fileName = path.split('/').pop() ?? ''
  return fileName.replace(/\.md$/, '')
}

function buildLangMap(files: Record<string, string>): Record<string, LoadedArticle> {
  const result: Record<string, LoadedArticle> = {}
  for (const [path, body] of Object.entries(files)) {
    const slug = slugFromPath(path)
    result[slug] = { slug, title: extractTitle(body), body }
  }
  return result
}

const ARTICLES_BY_LANG: Record<Lang, Record<string, LoadedArticle>> = {
  ru: buildLangMap(ruFiles),
  en: buildLangMap(enFiles),
}

// Возвращает русскую статью, если версии на текущем языке нет — база
// знаний остаётся полезной, пока EN-контент ещё выкатывается.
export function getArticle(lang: string, slug: string): LoadedArticle | undefined {
  const langMap = ARTICLES_BY_LANG[lang as Lang] ?? ARTICLES_BY_LANG.ru
  return langMap[slug] ?? ARTICLES_BY_LANG.ru[slug]
}

export function getArticlesForLang(lang: string): LoadedArticle[] {
  const langMap = ARTICLES_BY_LANG[lang as Lang] ?? ARTICLES_BY_LANG.ru
  return Object.values(langMap)
}
