<script setup lang="ts">
const props = withDefaults(defineProps<{ src: string; alt?: string; open: boolean }>(), { alt: '' })
const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const zoomed = ref(false)
const imageError = ref(false)

watch(() => props.open, async (value) => {
  if (value) {
    zoomed.value = false
    imageError.value = false
    await nextTick()
    if (dialog.value && !dialog.value.open) dialog.value.showModal()
  }
  else if (dialog.value?.open) {
    dialog.value.close()
  }
})

watch(() => props.src, () => {
  zoomed.value = false
  imageError.value = false
})

function closePreview() {
  dialog.value?.close()
}

function onClose() {
  emit('update:open', false)
}

onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="cover-preview-dialog" aria-label="图片放大预览" @click.self="closePreview" @close="onClose">
      <div class="cover-preview-toolbar">
        <span>图片预览</span>
        <div class="cover-preview-actions">
          <button type="button" :aria-pressed="zoomed" :disabled="imageError" @click="zoomed = !zoomed">{{ zoomed ? '适应屏幕' : '原始尺寸' }}</button>
          <button type="button" class="cover-preview-close" aria-label="关闭图片预览" title="关闭预览（Esc）" @click="closePreview">×</button>
        </div>
      </div>
      <div class="cover-preview-stage" :class="{ 'is-zoomed': zoomed }" @click.self="!zoomed && closePreview()">
        <p v-if="imageError" role="alert">图片加载失败，请稍后重试。</p>
        <img v-else :src="props.src" :alt="props.alt" referrerpolicy="no-referrer" class="cover-preview-image" @error="imageError = true">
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
.cover-preview-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cover-preview-toolbar {
  justify-content: space-between;
  font-family: system-ui, sans-serif;
  font-size: 13px;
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
  display: flex;
  min-width: 0;
  min-height: 0;
  align-items: center;
  justify-content: center;
  overflow: auto;
  overscroll-behavior: contain;
}

.cover-preview-image {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.cover-preview-stage.is-zoomed {
  display: block;
}

.is-zoomed .cover-preview-image {
  max-width: none;
  max-height: none;
  margin: auto;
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
}
</style>
