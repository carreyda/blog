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

const dragging = ref(false)
let dragOriginX = 0
let dragOriginY = 0
let dragScrollLeft = 0
let dragScrollTop = 0

function canPan() {
  const element = stage.value
  return Boolean(element && (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1))
}

function onStagePointerDown(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || event.button !== 0 || !canPan()) return
  const element = stage.value
  if (!element) return
  dragging.value = true
  dragOriginX = event.clientX
  dragOriginY = event.clientY
  dragScrollLeft = element.scrollLeft
  dragScrollTop = element.scrollTop
  element.setPointerCapture?.(event.pointerId)
}

function onStagePointerMove(event: PointerEvent) {
  if (!dragging.value) return
  const element = stage.value
  if (!element) return
  element.scrollLeft = dragScrollLeft - (event.clientX - dragOriginX)
  element.scrollTop = dragScrollTop - (event.clientY - dragOriginY)
}

function endStageDrag(event: PointerEvent) {
  if (!dragging.value) return
  dragging.value = false
  stage.value?.releasePointerCapture?.(event.pointerId)
}

function onWheel(event: WheelEvent) {
  if (imageError.value || !naturalWidth.value) return
  const stageElement = stage.value
  const imageElement = image.value
  if (!stageElement || !imageElement) return
  const rect = imageElement.getBoundingClientRect()
  if (rect.width === 0) return
  const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.004 : 0.0015))
  const currentScale = rect.width / naturalWidth.value
  const nextScale = Math.min(4, Math.max(0.25, currentScale * factor))
  if (Math.abs(nextScale - currentScale) < 0.002) return
  const stageRect = stageElement.getBoundingClientRect()
  const anchorX = event.clientX - rect.left
  const anchorY = event.clientY - rect.top
  const viewX = event.clientX - stageRect.left
  const viewY = event.clientY - stageRect.top
  mode.value = 'custom'
  zoom.value = Math.round(nextScale * 100) / 100
  void nextTick(() => {
    const width = Math.round(naturalWidth.value * zoom.value)
    const height = Math.round(naturalHeight.value * zoom.value)
    const offsetX = Math.max(0, (stageElement.clientWidth - width) / 2)
    const offsetY = Math.max(0, (stageElement.clientHeight - height) / 2)
    const ratio = zoom.value / currentScale
    stageElement.scrollLeft = offsetX + anchorX * ratio - viewX
    stageElement.scrollTop = offsetY + anchorY * ratio - viewY
  })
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
      <div
        ref="stage"
        class="cover-preview-stage"
        :class="{ 'is-dragging': dragging }"
        @click.self="maybeClose"
        @wheel.prevent="onWheel"
        @pointerdown="onStagePointerDown"
        @pointermove="onStagePointerMove"
        @pointerup="endStageDrag"
        @pointercancel="endStageDrag"
      >
        <p v-if="imageError" role="alert">图片加载失败，请稍后重试。</p>
        <div v-else class="cover-preview-canvas" @click.self="maybeClose">
          <img
            ref="previewImage"
            :src="props.src"
            :alt="props.alt"
            referrerpolicy="no-referrer"
            draggable="false"
            class="cover-preview-image"
            :class="{ 'is-loaded': naturalWidth > 0 }"
            :style="imageStyle"
            @load="onImageLoad"
            @error="imageError = true"
          >
        </div>
      </div>
      <div class="cover-preview-dock">
        <p v-if="props.alt" class="cover-preview-caption">{{ props.alt }}</p>
        <div class="cover-preview-toolbar" role="toolbar" aria-label="图片预览工具">
          <button type="button" aria-label="缩小" title="缩小（-）" :disabled="imageError" @click="zoomOut">
            <UIcon name="i-lucide-zoom-out" />
          </button>
          <span class="cover-preview-zoom" aria-live="polite">{{ zoomLabel }}</span>
          <button type="button" aria-label="放大" title="放大（+）" :disabled="imageError" @click="zoomIn">
            <UIcon name="i-lucide-zoom-in" />
          </button>
          <span class="cover-preview-divider" aria-hidden="true" />
          <button type="button" aria-label="原始尺寸" title="原始尺寸（1:1）" :aria-pressed="mode === 'actual'" :disabled="imageError" @click="showActualSize">
            <UIcon name="i-lucide-scan" />
          </button>
          <button type="button" aria-label="适应屏幕" title="适应屏幕" :aria-pressed="mode === 'fit'" :disabled="imageError" @click="showFit">
            <UIcon name="i-lucide-maximize" />
          </button>
          <span class="cover-preview-divider" aria-hidden="true" />
          <button type="button" aria-label="水平翻转" title="水平翻转（F）" :aria-pressed="flipHorizontal" :disabled="imageError" @click="toggleFlipHorizontal">
            <UIcon name="i-lucide-flip-horizontal-2" />
          </button>
          <button type="button" aria-label="垂直翻转" title="垂直翻转" :aria-pressed="flipVertical" :disabled="imageError" @click="toggleFlipVertical">
            <UIcon name="i-lucide-flip-vertical-2" />
          </button>
          <span class="cover-preview-divider" aria-hidden="true" />
          <button type="button" aria-label="重置" title="重置视图（0）" :disabled="imageError" @click="resetView">
            <UIcon name="i-lucide-rotate-ccw" />
          </button>
          <button type="button" class="cover-preview-close" aria-label="关闭图片预览" title="关闭预览（Esc）" @click="closePreview">
            <UIcon name="i-lucide-x" />
          </button>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
:global(html:has(.cover-preview-dialog[open])) {
  overflow: hidden;
  scrollbar-gutter: stable;
}

.cover-preview-dialog {
  width: 100%;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #fff;
}

.cover-preview-dialog[open] {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
}

.cover-preview-dialog::backdrop {
  background: rgb(0 0 0 / 92%);
}

.cover-preview-dock {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 8px 16px calc(16px + env(safe-area-inset-bottom));
}

.cover-preview-toolbar {
  display: flex;
  align-items: center;
  gap: 1px;
  max-width: calc(100vw - 24px);
  padding: 6px;
  border: 1px solid rgb(255 255 255 / 14%);
  border-radius: 14px;
  background: rgb(24 24 27 / 88%);
  box-shadow: 0 14px 44px rgb(0 0 0 / 45%);
  backdrop-filter: blur(14px);
  font-family: system-ui, sans-serif;
}

.cover-preview-toolbar button {
  display: grid;
  width: 36px;
  height: 36px;
  flex: none;
  place-items: center;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #e4e4e8;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;
}

.cover-preview-toolbar button svg {
  width: 17px;
  height: 17px;
}

.cover-preview-toolbar button:hover:not(:disabled) {
  background: rgb(255 255 255 / 10%);
  color: #fff;
}

.cover-preview-toolbar button[aria-pressed='true'] {
  background: color-mix(in srgb, var(--color-primary) 22%, transparent);
  color: var(--color-primary);
}

.cover-preview-toolbar button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.cover-preview-toolbar button:disabled {
  opacity: .45;
  cursor: default;
}

.cover-preview-toolbar .cover-preview-close:hover:not(:disabled) {
  background: rgb(248 113 113 / 18%);
  color: #fca5a5;
}

.cover-preview-zoom {
  min-width: 54px;
  padding: 0 2px;
  color: #d6d6dc;
  font-family: system-ui, sans-serif;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: center;
  user-select: none;
}

.cover-preview-divider {
  width: 1px;
  height: 18px;
  margin: 0 5px;
  flex: none;
  background: rgb(255 255 255 / 14%);
}

.cover-preview-stage {
  min-width: 0;
  min-height: 0;
  padding: clamp(8px, 2.4vh, 28px) clamp(8px, 3vw, 56px) 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgb(255 255 255 / 30%) transparent;
}

.cover-preview-stage.is-dragging {
  cursor: grabbing;
  user-select: none;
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
  cursor: grab;
  transition: opacity .2s ease;
  -webkit-user-drag: none;
}

.cover-preview-image.is-loaded {
  opacity: 1;
}

.cover-preview-caption {
  max-width: min(92vw, 720px);
  max-height: 54px;
  margin: 0;
  overflow: auto;
  color: #c9c9cf;
  font-family: system-ui, sans-serif;
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .cover-preview-stage {
    padding: 8px 8px 0;
  }

  .cover-preview-dock {
    gap: 6px;
    padding: 6px 8px calc(10px + env(safe-area-inset-bottom));
  }

  .cover-preview-caption {
    max-height: 42px;
    font-size: 11px;
  }

  .cover-preview-toolbar {
    gap: 0;
    padding: 5px;
    border-radius: 12px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .cover-preview-toolbar::-webkit-scrollbar {
    display: none;
  }

  .cover-preview-toolbar button {
    width: 32px;
    height: 32px;
  }

  .cover-preview-toolbar button svg {
    width: 16px;
    height: 16px;
  }

  .cover-preview-zoom {
    min-width: 46px;
    font-size: 11px;
  }

  .cover-preview-divider {
    margin: 0 3px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cover-preview-image,
  .cover-preview-toolbar button {
    transition: none;
  }
}
</style>
