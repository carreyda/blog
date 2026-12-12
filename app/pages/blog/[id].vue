<script setup lang="ts">
import type { ArticleWidthId } from '~/composables/useArticleWidth'

type Tag = { id: number; name: string; slug: string }
type TocItem = { id: string; text: string; level: number }
type Post = { id: number; title: string; summary: string; coverImageUrl: string | null; publishedAt: string; updatedAt: string; readingMinutes: number; tags: Tag[]; seoTitle: string | null; seoDescription: string | null; contentHtml: string; toc: TocItem[] }
type RelatedPost = { id: number; title: string; publishedAt: string; readingMinutes: number }
const route = useRoute()
const { data: response, error } = await useFetch<{ data: Post }>(`/api/posts/${route.params.id}`)
if (error.value || !response.value?.data) throw createError({ statusCode: error.value?.statusCode || 404, statusMessage: '文章不存在或已下线' })
const post = computed(() => response.value!.data)

const { data: relatedResponse } = await useFetch<{ data: { items: RelatedPost[] } }>('/api/posts', {
  query: { page: 1, pageSize: 6 },
})
const related = computed(() => (relatedResponse.value?.data.items || [])
  .filter(item => item.id !== post.value.id)
  .slice(0, 4))

const isFullscreen = ref(false)
const coverPreviewOpen = ref(false)
const tocOpen = ref(true)
const sideTitleVisible = ref(false)
const articleHeader = useTemplateRef<HTMLElement>('articleHeader')
const canEditPost = ref(false)
const { width: articleWidth, current: currentArticleWidth, widths: articleWidths, setWidth: setArticleWidth } = useArticleWidth()
const widthMenuOpen = ref(false)
const widthMenuRoot = useTemplateRef<HTMLElement>('widthMenuRoot')

function syncFullscreen(): void {
  isFullscreen.value = Boolean(document.fullscreenElement)
}
async function toggleFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen().catch(() => {})
}
onMounted(() => document.addEventListener('fullscreenchange', syncFullscreen))
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', syncFullscreen))

onMounted(() => {
  tocOpen.value = window.matchMedia('(min-width: 901px)').matches
})

onMounted(async () => {
  try {
    const session = await $fetch<{ data: { user: { role: string } } }>('/api/auth/session')
    canEditPost.value = session.data.user.role === 'ADMIN'
  } catch {
    canEditPost.value = false
  }
})

onMounted(() => {
  document.addEventListener('pointerdown', onWidthMenuPointerDown)
  document.addEventListener('keydown', onWidthMenuKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onWidthMenuPointerDown)
  document.removeEventListener('keydown', onWidthMenuKeydown)
})

const activeHeadingId = ref('')
let headingElements: HTMLElement[] = []
let spyTicking = false

function headerOffset(): number {
  const header = document.querySelector<HTMLElement>('.site-header')
  return (header?.offsetHeight || 60) + 25
}

function updateSideTitle(): void {
  const header = articleHeader.value
  sideTitleVisible.value = Boolean(header && header.getBoundingClientRect().bottom <= 0)
}

function scrollToArticleTop(): void {
  articleHeader.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function selectArticleWidth(id: ArticleWidthId): void {
  setArticleWidth(id)
  widthMenuOpen.value = false
  nextTick(() => {
    updateActiveHeading()
    updateSideTitle()
  })
}

function onWidthMenuPointerDown(event: PointerEvent): void {
  if (!widthMenuOpen.value) return
  const root = widthMenuRoot.value
  if (root && !root.contains(event.target as Node)) widthMenuOpen.value = false
}

function onWidthMenuKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') widthMenuOpen.value = false
}

function updateActiveHeading(): void {
  if (!headingElements.length) return
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
    activeHeadingId.value = headingElements[headingElements.length - 1]!.id
    return
  }
  const offset = headerOffset()
  let current = ''
  for (const element of headingElements) {
    if (element.getBoundingClientRect().top - offset <= 0) current = element.id
    else break
  }
  activeHeadingId.value = current || headingElements[0]!.id
}

function onSpyScroll(): void {
  if (spyTicking) return
  spyTicking = true
  requestAnimationFrame(() => {
    updateActiveHeading()
    updateSideTitle()
    spyTicking = false
  })
}

onMounted(() => {
  headingElements = post.value.toc
    .map(item => document.getElementById(item.id))
    .filter((element): element is HTMLElement => element instanceof HTMLElement)
  updateActiveHeading()
  updateSideTitle()
  window.addEventListener('scroll', onSpyScroll, { passive: true })
  window.addEventListener('resize', onSpyScroll)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onSpyScroll)
  window.removeEventListener('resize', onSpyScroll)
})

useSeoMeta({
  title: () => post.value.seoTitle || post.value.title,
  description: () => post.value.seoDescription || post.value.summary,
  ogTitle: () => post.value.seoTitle || post.value.title,
  ogDescription: () => post.value.seoDescription || post.value.summary,
  ogImage: () => post.value.coverImageUrl || undefined,
  ogType: 'article',
})
</script>

<template>
  <div class="article-page" :class="{ 'is-fullscreen': isFullscreen }">
    <aside class="article-rail" aria-label="阅读工具">
      <NuxtLink to="/blog" class="rail-button rail-back" aria-label="返回文章列表" title="返回文章列表">
        <UIcon name="i-lucide-arrow-left" />
      </NuxtLink>
      <button
        type="button"
        class="rail-button"
        :aria-label="isFullscreen ? '退出全屏' : '全屏阅读'"
        :title="isFullscreen ? '退出全屏' : '全屏阅读'"
        @click="toggleFullscreen"
      >
        <UIcon :name="isFullscreen ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'" />
      </button>

      <div ref="widthMenuRoot" class="rail-width">
        <button
          type="button"
          class="rail-button rail-width-toggle"
          :class="{ 'is-active': widthMenuOpen }"
          :aria-label="`阅读宽度：${currentArticleWidth.label}（点击选择）`"
          :title="`阅读宽度：${currentArticleWidth.label}`"
          aria-haspopup="menu"
          :aria-expanded="widthMenuOpen"
          @click="widthMenuOpen = !widthMenuOpen"
        >
          <UIcon name="i-lucide-columns-3" />
        </button>
        <Transition name="rail-menu">
          <div v-if="widthMenuOpen" class="rail-width-menu" role="menu" aria-label="阅读宽度">
            <button
              v-for="option in articleWidths"
              :key="option.id"
              type="button"
              class="rail-width-option"
              :class="{ 'is-active': option.id === articleWidth }"
              role="menuitemradio"
              :aria-checked="option.id === articleWidth"
              @click="selectArticleWidth(option.id)"
            >
              <UIcon v-if="option.id === articleWidth" name="i-lucide-check" class="rail-width-check" />
              <span>{{ option.label }}</span>
            </button>
          </div>
        </Transition>
      </div>

      <NuxtLink
        v-if="canEditPost"
        :to="`/admin/posts/${post.id}/edit`"
        class="rail-button rail-edit"
        aria-label="编辑文章"
        title="编辑文章"
      >
        <UIcon name="i-lucide-pencil" />
      </NuxtLink>
    </aside>

    <article class="article-card">
      <header ref="articleHeader" class="article-header">
        <h1>{{ post.title }}</h1>
        <div class="meta">
          <time :datetime="post.publishedAt" class="meta-item"><UIcon name="i-lucide-calendar" />{{ new Date(post.publishedAt).toLocaleDateString('zh-CN') }}</time>
          <span>·</span>
          <span class="meta-item"><UIcon name="i-lucide-clock" />{{ post.readingMinutes }} 分钟阅读</span>
          <template v-if="post.tags.length">
            <span>·</span>
            <NuxtLink v-for="tag in post.tags" :key="tag.id" :to="`/tags/${tag.slug}`">#{{ tag.name }}</NuxtLink>
          </template>
        </div>
        <p class="summary">{{ post.summary }}</p>
      </header>

      <ArticleImagePreview :html="post.contentHtml" />
      <ArticleComments :key="post.id" />
    </article>

    <aside class="article-side">
      <Transition name="side-title">
        <section v-if="sideTitleVisible" class="side-title-card" aria-label="当前文章">
          <button
            type="button"
            class="side-title-button"
            :aria-label="`回到文章顶部：${post.title}`"
            @click="scrollToArticleTop"
          >
            <span class="side-title-text">{{ post.title }}</span>
          </button>
        </section>
      </Transition>

      <CoverImage
        v-if="post.coverImageUrl"
        class="side-cover"
        :src="post.coverImageUrl"
        :alt="post.title"
        @preview="coverPreviewOpen = true"
      />

      <section v-if="post.toc.length" class="side-card">
        <details :open="tocOpen" class="side-details">
          <summary class="side-head">
            <span>目录</span>
            <span class="side-head-right">
              <span class="side-count">{{ post.toc.length }}</span>
              <UIcon name="i-lucide-chevron-down" class="side-caret" />
            </span>
          </summary>
          <nav class="toc" aria-label="文章目录">
            <a
              v-for="item in post.toc"
              :key="item.id"
              :href="`#${item.id}`"
              :style="{ paddingLeft: `${10 + (item.level - 2) * 14}px` }"
              :class="{ 'is-active': item.id === activeHeadingId }"
              :aria-current="item.id === activeHeadingId ? 'location' : undefined"
              @click="activeHeadingId = item.id"
            >{{ item.text }}</a>
          </nav>
        </details>
      </section>

      <section v-if="related.length" class="side-card">
        <div class="side-head side-head--static">
          <span>相关推荐</span>
        </div>
        <div class="related-list">
          <NuxtLink v-for="item in related" :key="item.id" :to="`/blog/${item.id}`" class="related-item">
            <span class="related-title">{{ item.title }}</span>
            <span class="related-meta">{{ item.readingMinutes }} 分钟阅读 · {{ new Date(item.publishedAt).toLocaleDateString('zh-CN') }}</span>
          </NuxtLink>
        </div>
      </section>
    </aside>

    <ImagePreviewDialog
      v-model:open="coverPreviewOpen"
      :src="post.coverImageUrl || ''"
      :alt="`封面预览：${post.title}`"
    />
  </div>
</template>

<style>
:root {
  --article-canvas: #f4f5f6;
  --article-card: #fff;
}

html.dark {
  --article-canvas: #0d0d0d;
  --article-card: #171717;
}

/* Reading-width presets (driven by useArticleWidth via html[data-article-width]).
   The fallback values in the rules below equal the "standard" preset. */
html[data-article-width='compact'] {
  --article-shell-max: 1392px;
  --article-card-max: 760px;
  --article-body-size: 15px;
}

html[data-article-width='standard'] {
  --article-shell-max: 1504px;
  --article-card-max: 872px;
  --article-body-size: 15px;
}

html[data-article-width='wide'] {
  --article-shell-max: 1672px;
  --article-card-max: 1040px;
  --article-body-size: 16px;
}

html[data-article-width='xl'] {
  --article-shell-max: 1832px;
  --article-card-max: 1180px;
  --article-body-size: 17px;
}

.site-shell .site-main--article {
  width: min(calc(100% - 64px), var(--article-shell-max, 1504px));
  transition: width .22s ease;
}

body:has(.article-page) {
  background: var(--article-canvas);
}

.article-page {
  display: grid;
  /* Equal flexible gutters keep the article centered; the TOC gets the right
     gutter and the reading tools the left one. The card grows with the chosen
     reading-width preset (fallback = standard 872px). */
  grid-template-columns: minmax(220px, 1fr) minmax(0, var(--article-card-max, 872px)) minmax(220px, 1fr);
  grid-template-areas: "rail card side";
  gap: 20px 24px;
  align-items: start;
  padding: 12px 0 24px;
  transition: grid-template-columns .22s ease;
}

/* Focus mode: keep only the article and the fullscreen toggle. */
.article-page.is-fullscreen .article-side,
.article-page.is-fullscreen .rail-back,
.article-page.is-fullscreen .rail-edit {
  display: none;
}

html:has(.article-page.is-fullscreen) .site-header {
  display: none;
}

.article-rail {
  position: sticky;
  top: calc(50vh - 44px);
  display: grid;
  grid-area: rail;
  gap: 10px;
  align-content: start;
  justify-items: center;
}

.rail-button {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid var(--color-border);
  border-radius: 50%;
  background: var(--article-card);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: color var(--radius-sm, .16s) ease, border-color .16s ease, background .16s ease;
}

.rail-button:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.rail-button :deep(svg) {
  font-size: 18px;
}

/* Reading-width picker: a small popover to the right of the rail button. */
.rail-width {
  position: relative;
}

.rail-width-toggle.is-active {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.rail-width-menu {
  position: absolute;
  top: 50%;
  left: calc(100% + 10px);
  z-index: 30;
  display: grid;
  min-width: 108px;
  gap: 2px;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--article-card);
  box-shadow: 0 12px 28px rgba(0, 0, 0, .35);
  transform: translateY(-50%);
}

.rail-width-option {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--color-text-secondary);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
}

.rail-width-option:hover {
  background: var(--color-background-secondary);
  color: var(--color-primary);
}

.rail-width-option.is-active {
  color: var(--color-primary);
  font-weight: 600;
}

.rail-width-check {
  flex: none;
  font-size: 13px;
}

.rail-menu-enter-active,
.rail-menu-leave-active {
  transition: opacity .16s ease, transform .16s ease;
}

.rail-menu-enter-from,
.rail-menu-leave-to {
  opacity: 0;
  transform: translate(-4px, -50%);
}

.article-card {
  display: grid;
  grid-area: card;
  min-width: 0;
  gap: 22px;
  padding: 34px 44px 44px;
  border-radius: 12px;
  background: var(--article-card);
}

.side-cover {
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-secondary);
}

/* Scroll-revealed article title pinned above the sidebar cards. */
.side-title-card {
  position: sticky;
  top: 0;
  z-index: 2;
  overflow: hidden;
  border-radius: 12px;
  background: var(--article-card);
}

.side-title-button {
  display: grid;
  width: 100%;
  gap: 4px;
  padding: 12px 16px;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}

.side-title-button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
  border-radius: 12px;
}

.side-title-text {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-text);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.side-title-button:hover .side-title-text {
  color: var(--color-primary);
}

.side-title-enter-active,
.side-title-leave-active {
  transition: opacity .18s ease, transform .18s ease;
}

.side-title-enter-from,
.side-title-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* Reclaim the title card's height so related posts stay inside the sticky column. */
.article-side:has(.side-title-card) .toc {
  max-height: calc(100vh - var(--side-top) - 330px);
}

.article-header {
  display: grid;
  gap: 14px;
  scroll-margin-top: calc(var(--site-header-height) + 24px);
}

.article-header h1 {
  margin: 2px 0 0;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -.02em;
  line-height: 1.32;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.meta-item :deep(svg) {
  width: 13px;
  height: 13px;
  color: var(--color-text-muted);
}

.meta a {
  color: var(--color-primary);
}

.summary {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 15px;
  line-height: 1.75;
}

.article-side {
  position: sticky;
  /* Keep the resting offset (12px page padding + 48px main margin) so the column pins in
     place instead of sliding 40px up the moment it becomes sticky. */
  --side-top: calc(var(--site-header-height) + 60px);
  top: var(--side-top);
  display: grid;
  grid-area: side;
  gap: 12px;
  /* Auto rows must stay at their content size. With the column height capped, the
     default stretch alignment can hand the leftover height to the cover row and
     shrink it below the 16:9 image height, which then overlaps the TOC card. */
  grid-auto-rows: max-content;
  align-content: start;
  /* Leave room for the page footer + bottom margins (136px) so the column keeps the same
     60px gap under the header even when the page is scrolled to the end; taller sidebar
     content scrolls inside the column instead of sliding the whole column up. */
  max-height: calc(100vh - var(--side-top) - 140px);
  overflow-y: auto;
  overscroll-behavior: contain;
  /* The column still scrolls when the viewport is too short, but the scrollbar itself is
     hidden so the sidebar edge stays flush with the page content. */
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.article-side::-webkit-scrollbar {
  display: none;
}

.side-card {
  padding: 14px 16px 16px;
  border-radius: 12px;
  background: var(--article-card);
}

.side-details summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  list-style: none;
  cursor: pointer;
}

.side-details summary::-webkit-details-marker {
  display: none;
}

.side-head {
  margin-bottom: 10px;
  color: var(--color-text);
  font-size: 13px;
  font-weight: 700;
}

.side-head--static {
  margin-bottom: 8px;
}

.side-count {
  color: var(--color-text-muted);
  font-size: 11px;
  font-weight: 500;
}

.side-head-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.side-caret {
  font-size: 14px;
  color: var(--color-text-muted);
  transition: transform .16s ease;
}

.side-details[open] .side-caret {
  transform: rotate(180deg);
}

.toc {
  display: grid;
  /* Room for the card chrome and the related list below, so the whole column still fits
     under the header instead of running off the bottom of the screen. */
  max-height: calc(100vh - var(--side-top) - 250px);
  gap: 3px;
  margin: -4px -10px;
  padding: 4px 10px;
  overflow-y: auto;
  overscroll-behavior: contain;
  font-size: 12px;
}

.toc a {
  display: block;
  padding: 4px 10px;
  color: var(--color-text-secondary);
  line-height: 1.55;
  border-radius: 6px;
  transition: color .15s ease, background-color .15s ease;
}

.toc a:hover {
  color: var(--color-primary);
  background: var(--color-background-secondary);
}

.toc a.is-active {
  color: var(--color-primary);
  font-weight: 600;
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
}

.related-list {
  display: grid;
  gap: 12px;
}

.related-item {
  display: grid;
  gap: 4px;
}

.related-title {
  color: var(--color-text);
  font-size: 12.5px;
  line-height: 1.5;
}

.related-item:hover .related-title {
  color: var(--color-primary);
}

.related-meta {
  color: var(--color-text-muted);
  font-size: 11px;
}

.markdown-body {
  min-width: 0;
  font-family: system-ui,"Microsoft YaHei UI","Microsoft YaHei",sans-serif;
  font-size: var(--article-body-size, 15px);
  line-height: 1.85;
  overflow-wrap: anywhere;
}

.markdown-body h1,.markdown-body h2,.markdown-body h3,.markdown-body h4 {
  scroll-margin-top: calc(var(--site-header-height) + 24px);
  margin: 1.8em 0 .7em;
  line-height: 1.35;
  letter-spacing: -.02em;
}

.markdown-body h2 {
  padding-bottom: .35em;
  border-bottom: 1px solid var(--color-border);
  font-size: 23px;
}

.markdown-body h3 {
  font-size: 19px;
}

.markdown-body p {
  margin: 1em 0;
}

.markdown-body a {
  color: var(--color-primary);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.markdown-body img {
  max-width: 100%;
  height: auto;
  border-radius: var(--radius-sm);
  vertical-align: middle;
}

.markdown-body p>img:only-child {
  display: block;
  margin: 24px auto;
}

.markdown-body picture {
  display: block;
  max-width: 100%;
  margin: 24px auto;
  text-align: center;
}

.markdown-body picture img {
  display: inline-block;
}

.markdown-body blockquote {
  margin: 20px 0;
  padding: 2px 18px;
  border-left: 3px solid var(--color-primary);
  color: var(--color-text-secondary);
}

.markdown-body code {
  padding: .18em .38em;
  border-radius: 4px;
  background: var(--color-background-secondary);
  font-family: ui-monospace,SFMono-Regular,Consolas,monospace;
  font-size: .88em;
}

.markdown-body pre {
  margin: 22px 0;
  padding: 18px;
  border-radius: var(--radius-md);
  overflow: auto;
}

.markdown-body pre code {
  padding: 0;
  background: none;
}

.markdown-body table {
  display: block;
  width: 100%;
  border-collapse: collapse;
  overflow-x: auto;
}

.markdown-body th,.markdown-body td {
  padding: 9px 12px;
  border: 1px solid var(--color-border);
  text-align: left;
}

.markdown-body hr {
  margin: 32px 0;
  border: 0;
  border-top: 1px solid var(--color-border);
}

.markdown-body li {
  margin: .35em 0;
}

@media (min-width: 1181px) {
  /* Keep the reading tools next to the centered article instead of the far page edge. */
  .article-rail {
    justify-items: end;
  }
}

@media (max-width: 1180px) {
  .article-page {
    grid-template-columns: 44px minmax(0, 1fr);
    grid-template-areas: "rail card" "rail side";
  }

  .article-rail {
    position: static;
  }

  .article-side {
    position: static;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    /* The static sidebar is laid out under the article, not pinned to the viewport. */
    max-height: none;
    overflow: visible;
  }

  /* A lone sidebar card should use the whole row instead of half of it. */
  .article-side:not(:has(.side-card ~ .side-card)) .side-card {
    grid-column: 1 / -1;
  }

  .side-cover {
    grid-column: 1 / -1;
    justify-self: center;
    width: min(100%, 360px);
  }

  /* The sidebar is static below the article at this width, so the scroll-revealed
     title would sit far above the reading position. */
  .side-title-card {
    display: none;
  }

  .toc {
    max-height: calc(100vh - var(--site-header-height) - 200px);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* The width presets are a desktop reading aid; keep the body size stable on
     smaller screens. */
  html[data-article-width] {
    --article-body-size: 15px;
  }
}

@media (max-width: 900px) {
  .article-page {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "side" "card";
    gap: 12px;
    padding: 8px 0 20px;
  }

  .article-rail {
    display: none;
  }

  .article-card {
    gap: 16px;
    padding: 22px 18px 28px;
    border-radius: 10px;
  }

  .side-cover {
    width: 100%;
    border-radius: 10px;
  }

  .article-header h1 {
    font-size: 24px;
  }

  .toc {
    max-height: none;
  }
}

@media (max-width: 640px) {
  .article-side {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-shell .site-main--article,
  .article-page {
    transition: none;
  }
}
</style>
