<script setup lang="ts">
type Bookmark = { id: number; name: string; description: string; iconUrl: string | null; url: string }

const props = defineProps<{
  bookmark: Bookmark
  draggable?: boolean
  isDragging?: boolean
  dropPosition?: 'before' | 'after' | null
}>()

const emit = defineEmits<{
  dragstart: [event: DragEvent]
  dragover: [event: DragEvent]
  dragleave: []
  drop: [event: DragEvent]
  dragend: []
}>()

const iconImage = ref<HTMLImageElement | null>(null)
const iconLoaded = ref(false)
const iconBroken = ref(false)

function syncIconState(): void {
  const image = iconImage.value
  if (!image || !image.complete) return

  if (image.naturalWidth > 0) {
    iconLoaded.value = true
  } else {
    iconBroken.value = true
  }
}

watch(() => props.bookmark.iconUrl, async () => {
  iconLoaded.value = false
  iconBroken.value = false
  await nextTick()
  syncIconState()
})

onMounted(syncIconState)

const hostname = computed(() => {
  try {
    return new URL(props.bookmark.url).hostname.replace(/^www\./, '')
  } catch {
    return props.bookmark.url
  }
})
</script>

<template>
  <a
    class="bookmark-card"
    :class="{
      'is-dragging': isDragging,
      'is-drop-before': dropPosition === 'before',
      'is-drop-after': dropPosition === 'after',
    }"
    :href="bookmark.url"
    target="_blank"
    rel="noopener noreferrer"
    draggable="false"
    @dragover="emit('dragover', $event)"
    @dragleave="emit('dragleave')"
    @drop.prevent="emit('drop', $event)"
    @dragend="emit('dragend')"
  >
    <span class="card-head">
      <span class="card-icon" :class="{ 'is-loaded': iconLoaded, 'is-failed': iconBroken }">
        <img
          v-if="bookmark.iconUrl && !iconBroken"
          ref="iconImage"
          :src="bookmark.iconUrl"
          alt=""
          loading="lazy"
          decoding="async"
          @load="iconLoaded = true"
          @error="iconBroken = true"
        >
        <span v-if="bookmark.iconUrl && !iconBroken && !iconLoaded" class="card-icon-skeleton" aria-hidden="true" />
        <UIcon v-else-if="!bookmark.iconUrl || iconBroken" name="i-lucide-globe-2" />
      </span>
      <strong class="card-name">{{ bookmark.name }}</strong>
      <span
        v-if="draggable"
        class="card-drag"
        draggable="true"
        title="拖拽调整顺序"
        aria-label="拖拽调整顺序"
        @dragstart.stop="emit('dragstart', $event)"
        @click.prevent
      >
        <UIcon name="i-lucide-grip-vertical" />
      </span>
    </span>
    <p v-if="bookmark.description" class="card-desc">{{ bookmark.description }}</p>
    <span class="card-meta">
      <span class="card-host">{{ hostname }}</span>
      <UIcon class="card-arrow" name="i-lucide-arrow-up-right" />
    </span>
  </a>
</template>

<style scoped>
.bookmark-card {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 142px;
  flex-direction: column;
  padding: 15px 16px 14px;
  border: 1px solid var(--color-border);
  border-radius: 11px;
  background: var(--color-background-secondary);
  color: inherit;
  text-decoration: none;
  transition: border-color .18s ease, background-color .18s ease, opacity .18s ease;
}

.bookmark-card:hover {
  border-color: color-mix(in srgb, var(--color-primary) 48%, var(--color-border));
}

.bookmark-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.bookmark-card.is-dragging {
  opacity: .45;
}

.bookmark-card.is-drop-before::before,
.bookmark-card.is-drop-after::after {
  position: absolute;
  top: 10px;
  bottom: 10px;
  width: 2px;
  border-radius: 2px;
  background: var(--color-primary);
  content: '';
}

.bookmark-card.is-drop-before::before {
  left: -8px;
}

.bookmark-card.is-drop-after::after {
  right: -8px;
}

.card-head {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
}

.card-icon {
  display: grid;
  position: relative;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-background);
  color: var(--color-primary);
  place-items: center;
}

.card-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity .25s ease;
}

.card-icon.is-loaded img {
  opacity: 1;
}

.card-icon-skeleton {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, var(--color-background) 20%, var(--color-border) 40%, var(--color-background) 60%);
  background-size: 200% 100%;
  animation: bookmark-icon-shimmer 1.2s linear infinite;
}

@keyframes bookmark-icon-shimmer {
  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .card-icon-skeleton {
    animation: none;
  }
}

.card-icon svg {
  width: 15px;
  height: 15px;
}

.card-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei UI', 'PingFang SC', sans-serif;
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-drag {
  display: grid;
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  border-radius: 5px;
  color: var(--color-text-muted);
  cursor: grab;
  opacity: .7;
  place-items: center;
  transition: opacity .15s ease, color .15s ease, background-color .15s ease;
  user-select: none;
}

.card-drag:hover {
  background: var(--color-background);
  color: var(--color-text);
  opacity: 1;
}

.card-drag:active {
  cursor: grabbing;
}

.card-drag svg {
  width: 13px;
  height: 13px;
}

.card-desc {
  display: -webkit-box;
  margin: 10px 0 0;
  overflow: hidden;
  color: var(--color-text-secondary);
  font-family: system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei UI', 'PingFang SC', sans-serif;
  font-size: 12px;
  line-height: 1.65;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 14px;
  color: var(--color-text-muted);
  font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace;
  font-size: 10px;
  letter-spacing: .01em;
}

.card-host {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-arrow {
  width: 12px;
  height: 12px;
  flex: 0 0 auto;
  transition: color .18s ease, transform .18s ease;
}

.bookmark-card:hover .card-arrow {
  color: var(--color-primary);
  transform: translate(1px, -1px);
}
</style>
