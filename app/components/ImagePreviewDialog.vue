<script setup lang="ts">
type PreviewMode = 'fit' | 'actual' | 'custom'

const props = withDefaults(defineProps<{ src: string; alt?: string; open: boolean }>(), { alt: '' })
const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const stage = useTemplateRef<HTMLDivElement>('stage')
const image = useTemplateRef<HTMLImageElement>('previewImage')
const imageError = ref(false)
const mode = ref<PreviewMode>('fit')
const zoom = ref(1)
const flipHorizontal = ref(false)
const flipVertical = ref(false)
const naturalWidth = ref(0)
const naturalHeight = ref(0)
const fitWidth = ref(0)
const fitHeight = ref(0)

let resizeObserver: ResizeObserver | null = null

const isAdjusted = computed(() => mode.value !== 'fit' || flipHorizontal.value || flipVertical.value)

const zoomLabel = computed(() => {
  if (mode.value === 'actual') return '100%'
  if (mode.value === 'custom') return `${Math.round(zoom.value * 100)}%`
  return '适应屏幕'
})

const displaySize = computed(() => {
  if (!naturalWidth.value || !naturalHeight.value) return { width: 0, height: 0 }
  if (mode.value === 'fit') return { width: fitWidth.value, height: fitHeight.value }
  if (mode.value === 'actual') return { width: naturalWidth.value, height: naturalHeight.value }
  return {
    width: Math.round(naturalWidth.value * zoom.value),
    height: Math.round(naturalHeight.value * zoom.value),
  }
})

const imageStyle = computed(() => {
  const style: Record<string, string> = {}
  const { width, height } = displaySize.value
  if (width > 0 && height > 0) {
    style.width = `${width}px`
    style.height = `${height}px`
  }
  const transforms: string[] = []
  if (flipHorizontal.value) transforms.push('scaleX(-1)')
  if (flipVertical.value) transforms.push('scaleY(-1)')
  if (transforms.length) style.transform = transforms.join(' ')
  return style
})

function resetView() {
  mode.value = 'fit'
  zoom.value = 1
  flipHorizontal.value = false
  flipVertical.value = false
}

function syncFitSize() {
  if (!naturalWidth.value || !naturalHeight.value) return
  const rect = stage.value?.getBoundingClientRect()
  if (!rect || rect.width === 0 || rect.height === 0) return
  const scale = Math.min(1, rect.width / naturalWidth.value, rect.height / naturalHeight.value)
  fitWidth.value = Math.round(naturalWidth.value * scale)
  fitHeight.value = Math.round(naturalHeight.value * scale)
}

function syncImageState() {
  const element = image.value
  if (!element || !element.complete || element.naturalWidth === 0) return
  naturalWidth.value = element.naturalWidth
  naturalHeight.value = element.naturalHeight
  imageError.value = false
  syncFitSize()
}

function onImageLoad(event: Event) {
  const loaded = event.target as HTMLImageElement
  naturalWidth.value = loaded.naturalWidth
  naturalHeight.value = loaded.naturalHeight
  imageError.value = false
  syncFitSize()
}

function baseScale() {
  if (mode.value === 'custom') return zoom.value
  if (mode.value === 'actual') return 1
  if (!naturalWidth.value || !naturalHeight.value) return 1
  const rect = stage.value?.getBoundingClientRect()
  if (!rect || rect.width === 0 || rect.height === 0) return 1
  return Math.min(1, rect.width / naturalWidth.value, rect.height / naturalHeight.value)
}

function setZoom(next: number) {
  if (imageError.value) return
  mode.value = 'custom'
  zoom.value = Math.min(4, Math.max(0.25, Math.round(next * 100) / 100))
}

function zoomIn() {
  setZoom(baseScale() * 1.25)
}

function zoomOut() {
  setZoom(baseScale() * 0.8)
}

function showActualSize() {
  mode.value = 'actual'
  zoom.value = 1
}

function showFit() {
  mode.value = 'fit'
  zoom.value = 1
  nextTick(syncFitSize)
}

function toggleFlipHorizontal() {
  flipHorizontal.value = !flipHorizontal.value
}

function toggleFlipVertical() {
  flipVertical.value = !flipVertical.value
}

function maybeClose() {
  if (!isAdjusted.value) closePreview()
}

function onKeydown(event: KeyboardEvent) {
  if (imageError.value) return
  switch (event.key) {
    case '+':
    case '=':
      event.preventDefault()
      zoomIn()
      break
    case '-':
    case '_':
      event.preventDefault()
      zoomOut()
      break
    case '0':
      event.preventDefault()
      resetView()
      break
    case 'f':
    case 'F':
      event.preventDefault()
      toggleFlipHorizontal()
      break
  }
}

watch(() => props.open, async (value) => {
  if (value) {
    resetView()
    imageError.value = false
    await nextTick()
    if (dialog.value && !dialog.value.open) dialog.value.showModal()
    await nextTick()
    syncImageState()
    syncFitSize()
  }
  else if (dialog.value?.open) {
    dialog.value.close()
  }
})

watch(() => props.src, () => {
  resetView()
  naturalWidth.value = 0
  naturalHeight.value = 0
  fitWidth.value = 0
  fitHeight.value = 0
  imageError.value = false
})

function closePreview() {
  dialog.value?.close()
}

function onClose() {
  emit('update:open', false)
}

onMounted(() => {
  if (!stage.value) return
  resizeObserver = new ResizeObserver(() => {
    if (mode.value === 'fit') syncFitSize()
  })
  resizeObserver.observe(stage.value)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (dialog.value?.open) dialog.value.close()
})
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="cover-preview-dialog" aria-label="图片放大预览" @click.self="closePreview" @close="onClose" @keydown="onKeydown">
      <div class="cover-preview-toolbar">
        <span>图片预览</span>
        <div class="cover-preview-actions">
          <div class="cover-preview-zoom-group" role="group" aria-label="缩放">
            <button type="button" aria-label="缩小" title="缩小（-）" :disabled="imageError" @click="zoomOut">−</button>
            <span class="cover-preview-zoom" aria-live="polite">{{ zoomLabel }}</span>
            <button type="button" aria-label="放大" title="放大（+）" :disabled="imageError" @click="zoomIn">+</button>
          </div>
          <button type="button" :aria-pressed="mode === 'actual'" :disabled="imageError" @click="showActualSize">原始尺寸</button>
          <button type="button" :aria-pressed="mode === 'fit'" :disabled="imageError" @click="showFit">适应屏幕</button>
          <button type="button" :aria-pressed="flipHorizontal" :disabled="imageError" @click="toggleFlipHorizontal">水平翻转</button>
          <button type="button" :aria-pressed="flipVertical" :disabled="imageError" @click="toggleFlipVertical">垂直翻转</button>
          <button type="button" :disabled="imageError" @click="resetView">重置</button>
          <button type="button" class="cover-preview-close" aria-label="关闭图片预览" title="关闭预览（Esc）" @click="closePreview">×</button>
        </div>
      </div>
      <div ref="stage" class="cover-preview-stage" @click.self="maybeClose">
        <p v-if="imageError" role="alert">图片加载失败，请稍后重试。</p>
        <div v-else class="cover-preview-canvas" @click.self="maybeClose">
          <img
            ref="previewImage"
            :src="props.src"
            :alt="props.alt"
            referrerpolicy="no-referrer"
            class="cover-preview-image"
            :class="{ 'is-loaded': naturalWidth > 0 }"
            :style="imageStyle"
            @load="onImageLoad"
            @error="imageError = true"
          >
        </div>
      </div>
      <p v-if="props.alt" class="cover-preview-caption">{{ props.alt }}</p>
    </dialog>
  </Teleport>
</template>

<style scoped>
:global(html:has(.cover-preview-dialog[open])) {
  overflow: hidden;
  scrollbar-gutter: stable;
}

.cover-preview-dialog {
  width: calc(100% - 32px);
  max-width: none;
  height: calc(100dvh - 32px);
  max-height: none;
  margin: auto;
  padding: 16px;
  border: 0;
  background: transparent;
  color: #fff;
}

.cover-preview-dialog[open] {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 16px;
}

.cover-preview-dialog::backdrop {
  background: rgb(0 0 0 / 88%);
}

.cover-preview-toolbar,
.cover-preview-actions,
.cover-preview-zoom-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cover-preview-toolbar {
  justify-content: space-between;
  gap: 16px;
  font-family: system-ui, sans-serif;
  font-size: 13px;
}

.cover-preview-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.cover-preview-zoom-group {
  gap: 0;
  border: 1px solid #ffffff40;
  border-radius: 8px;
  overflow: hidden;
}

.cover-preview-zoom-group button {
  border: 0;
  border-radius: 0;
}

.cover-preview-zoom {
  min-width: 58px;
  padding: 0 4px;
  color: #ddd;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.cover-preview-actions button {
  min-height: 40px;
  padding: 8px 14px;
  border: 1px solid #ffffff40;
  border-radius: 8px;
  background: #ffffff12;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.cover-preview-actions button:hover {
  background: #ffffff25;
}

.cover-preview-actions button[aria-pressed='true'] {
  border-color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 22%, transparent);
}

.cover-preview-actions button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}

.cover-preview-actions button:disabled {
  opacity: .5;
  cursor: default;
}

.cover-preview-actions .cover-preview-close {
  width: 40px;
  padding: 0;
  font-size: 26px;
  line-height: 1;
}

.cover-preview-stage {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

.cover-preview-stage > p[role='alert'] {
  display: grid;
  height: 100%;
  margin: 0;
  place-items: center;
  color: #ddd;
  font-size: 13px;
}

.cover-preview-canvas {
  display: flex;
  min-width: 100%;
  min-height: 100%;
  align-items: center;
  justify-content: center;
}

.cover-preview-image {
  display: block;
  flex: none;
  max-width: none;
  max-height: none;
  opacity: 0;
  transition: opacity .2s ease;
}

.cover-preview-image.is-loaded {
  opacity: 1;
}

.cover-preview-caption {
  max-height: 80px;
  margin: 0;
  overflow: auto;
  color: #ddd;
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .cover-preview-dialog {
    width: 100%;
    height: 100dvh;
    padding: 12px;
  }

  .cover-preview-dialog[open] {
    gap: 12px;
  }

  .cover-preview-toolbar {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .cover-preview-actions {
    justify-content: flex-start;
  }

  .cover-preview-actions button {
    min-height: 34px;
    padding: 6px 10px;
  }
}
</style>
