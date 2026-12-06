/**
 * Article reading width.
 *
 * The actual size ramps live in `app/pages/blog/[id].vue` keyed by
 * `html[data-article-width]`. This composable decides which preset is active and
 * persists it in a cookie so SSR renders the correct width on the first frame
 * (no flash of the default width).
 */

export type ArticleWidthId = 'compact' | 'standard' | 'wide' | 'xl'

export interface ArticleWidthOption {
  id: ArticleWidthId
  label: string
}

export const ARTICLE_WIDTHS: ArticleWidthOption[] = [
  { id: 'compact', label: '紧凑' },
  { id: 'standard', label: '标准' },
  { id: 'wide', label: '宽' },
  { id: 'xl', label: '超宽' },
]

export const DEFAULT_ARTICLE_WIDTH: ArticleWidthId = 'standard'

const isArticleWidthId = (value: unknown): value is ArticleWidthId =>
  ARTICLE_WIDTHS.some(width => width.id === value)

export function useArticleWidth() {
  const cookie = useCookie<string>('article-width', {
    default: () => DEFAULT_ARTICLE_WIDTH,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  })

  const width = computed<ArticleWidthId>(() =>
    isArticleWidthId(cookie.value) ? cookie.value : DEFAULT_ARTICLE_WIDTH,
  )

  const current = computed<ArticleWidthOption>(
    () => ARTICLE_WIDTHS.find(item => item.id === width.value) ?? ARTICLE_WIDTHS[1]!,
  )

  function setWidth(id: ArticleWidthId) {
    cookie.value = id
  }

  // Drive the sizing ramp from <html>; the attribute disappears when the article
  // page unmounts, so it never leaks to other pages.
  useHead({
    htmlAttrs: {
      'data-article-width': width,
    },
  })

  return { width, current, widths: ARTICLE_WIDTHS, setWidth }
}
