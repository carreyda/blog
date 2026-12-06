<script setup lang="ts">
const container = ref<HTMLElement | null>(null)
const colorMode = useColorMode()
const route = useRoute()

const GISCUS = {
  repo: 'carreyda/blog',
  repoId: 'R_kgDOT8kqGQ',
  category: 'Announcements',
  categoryId: 'DIC_kwDOT8kqGc4DM0Jh',
  mapping: 'pathname',
  strict: '0',
  reactionsEnabled: '1',
  emitMetadata: '0',
  inputPosition: 'bottom',
  lang: 'zh-CN',
  loading: 'lazy',
} as const

function themeName(): string {
  return colorMode.value === 'dark' ? 'dark' : 'light'
}

function render(): void {
  const host = container.value
  if (!host) return
  host.innerHTML = ''

  const mount = document.createElement('div')
  mount.className = 'giscus'

  const script = document.createElement('script')
  script.src = 'https://giscus.app/client.js'
  script.async = true
  script.crossOrigin = 'anonymous'

  const data: Record<string, string> = {
    repo: GISCUS.repo,
    'repo-id': GISCUS.repoId,
    category: GISCUS.category,
    'category-id': GISCUS.categoryId,
    mapping: GISCUS.mapping,
    strict: GISCUS.strict,
    'reactions-enabled': GISCUS.reactionsEnabled,
    'emit-metadata': GISCUS.emitMetadata,
    'input-position': GISCUS.inputPosition,
    lang: GISCUS.lang,
    loading: GISCUS.loading,
    theme: themeName(),
  }

  for (const [key, value] of Object.entries(data)) {
    script.setAttribute(`data-${key}`, value)
  }

  mount.appendChild(script)
  host.appendChild(mount)
}

onMounted(render)

// 同一页面组件在文章之间切换时，重新挂载对应的 discussion
watch(() => route.fullPath, async () => {
  await nextTick()
  render()
})

// 站点手动切换明暗时同步 iframe 主题
watch(() => colorMode.value, (mode) => {
  const frame = document.querySelector<HTMLIFrameElement>('iframe.giscus-frame')
  frame?.contentWindow?.postMessage(
    { giscus: { setConfig: { theme: mode === 'dark' ? 'dark' : 'light' } } },
    'https://giscus.app',
  )
})

onBeforeUnmount(() => {
  if (container.value) container.value.innerHTML = ''
})
</script>

<template>
  <section class="article-comments" aria-label="评论">
    <h2>评论</h2>
    <div ref="container" class="giscus-host" />
  </section>
</template>

<style scoped>
.article-comments {
  margin-top: 36px;
  padding-top: 26px;
  border-top: 1px solid var(--color-border);
}

.article-comments h2 {
  margin: 0 0 10px;
  font-size: 16px;
  font-weight: 600;
}

.giscus-host {
  min-height: 180px;
}
</style>
