<script setup lang="ts">
const props = defineProps<{ html: string }>()
const content = useTemplateRef<HTMLDivElement>('content')
const preview = ref<{ src: string; alt: string } | null>(null)
const previewOpen = ref(false)
let trigger: HTMLImageElement | null = null

function prepareImages() {
  content.value?.querySelectorAll('img').forEach((image) => {
    image.tabIndex = 0
    image.setAttribute('role', 'button')
    image.setAttribute('aria-haspopup', 'dialog')
    image.setAttribute('aria-label', image.alt ? `放大预览图片：${image.alt}` : '放大预览图片')
  })
}

function openPreview(event: MouseEvent | KeyboardEvent) {
  const image = event.target
  if (!(image instanceof HTMLImageElement)) return
  if (event instanceof MouseEvent && (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return
  const src = image.currentSrc || image.src
  if (!src) return

  event.preventDefault()
  trigger = image
  preview.value = { src, alt: image.alt || image.title || '' }
  previewOpen.value = true
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') void openPreview(event)
}

onMounted(prepareImages)
watch(() => props.html, async () => {
  previewOpen.value = false
  await nextTick()
  prepareImages()
}, { flush: 'post' })
watch(previewOpen, (open) => {
  if (open) return
  const previous = trigger
  trigger = null
  preview.value = null
  if (previous?.isConnected) previous.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  previewOpen.value = false
})
</script>

<template>
  <div ref="content" class="markdown-body article-image-content" @click="openPreview" @keydown="onKeydown" v-html="props.html" />
  <ImagePreviewDialog v-model:open="previewOpen" :src="preview?.src || ''" :alt="preview?.alt || ''" />
</template>

<style scoped>
.article-image-content :deep(img) { cursor: zoom-in; }
.article-image-content :deep(img:focus-visible) { outline: 2px solid var(--color-primary); outline-offset: 4px; }
</style>
