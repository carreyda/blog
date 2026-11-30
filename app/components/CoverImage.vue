<script setup lang="ts">
const props = withDefaults(defineProps<{ src: string; alt?: string; eager?: boolean }>(), { alt: '', eager: false })
const emit = defineEmits<{ preview: [] }>()

const image = useTemplateRef<HTMLImageElement>('image')
const loaded = ref(false)
const failed = ref(false)

function syncFromImage() {
  const el = image.value
  if (!el || !el.complete) return
  if (el.naturalWidth > 0) loaded.value = true
  else failed.value = true
}

function onPreview() {
  if (!failed.value) emit('preview')
}

onMounted(syncFromImage)
watch(() => props.src, async () => {
  loaded.value = false
  failed.value = false
  await nextTick()
  syncFromImage()
})
</script>

<template>
  <button
    type="button"
    class="cover-image"
    :class="{ 'is-loaded': loaded, 'is-failed': failed }"
    :aria-label="alt ? `放大预览：${alt}` : '放大预览图片'"
    @click="onPreview"
  >
    <img
      v-if="!failed"
      ref="image"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : 'auto'"
      decoding="async"
      @load="loaded = true"
      @error="failed = true"
    >
    <span v-if="!loaded && !failed" class="cover-image-skeleton" aria-hidden="true" />
    <span v-else-if="failed" class="cover-image-fallback" aria-hidden="true">
      <UIcon name="i-lucide-image-off" />
    </span>
    <span v-if="loaded" class="cover-image-zoom" aria-hidden="true">
      <UIcon name="i-lucide-maximize-2" />
    </span>
  </button>
</template>

<style scoped>
.cover-image {
  position: relative;
  display: block;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 0;
  background: var(--color-background-secondary);
  cursor: zoom-in;
}

.cover-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity .25s ease;
}

.cover-image.is-loaded img {
  opacity: 1;
}

.cover-image-skeleton {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, var(--color-background-secondary) 20%, var(--color-border) 40%, var(--color-background-secondary) 60%);
  background-size: 200% 100%;
  animation: cover-shimmer 1.2s linear infinite;
}

.cover-image-fallback {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--color-text-muted);
  font-size: 20px;
}

.cover-image-zoom {
  position: absolute;
  right: 6px;
  bottom: 6px;
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border-radius: 6px;
  background: rgb(0 0 0 / 55%);
  color: #fff;
  opacity: 0;
  transition: opacity .15s ease;
}

.cover-image-zoom svg {
  width: 12px;
  height: 12px;
}

.cover-image:hover .cover-image-zoom,
.cover-image:focus-visible .cover-image-zoom {
  opacity: 1;
}

.cover-image:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

@keyframes cover-shimmer {
  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cover-image-skeleton {
    animation: none;
  }
}
</style>
