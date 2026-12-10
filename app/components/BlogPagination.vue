<script setup lang="ts">
const props = withDefaults(defineProps<{
  page: number
  total: number
  pageSize: number
  pageSizes?: number[]
}>(), {
  pageSizes: () => [10, 20, 30, 50],
})

const emit = defineEmits<{
  'update:page': [page: number]
  'update:pageSize': [size: number]
}>()

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / Math.max(1, props.pageSize))))
const currentPage = computed(() => Math.min(totalPages.value, Math.max(1, props.page)))
const rangeStart = computed(() => (props.total === 0 ? 0 : (currentPage.value - 1) * props.pageSize + 1))
const rangeEnd = computed(() => Math.min(props.total, currentPage.value * props.pageSize))

type PageItem = number | 'ellipsis'

const pageItems = computed<PageItem[]>(() => {
  const total = totalPages.value
  const current = currentPage.value
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)

  const pages = new Set<number>([1, total, current])
  if (current <= 4) [2, 3, 4, 5].forEach(page => pages.add(page))
  if (current >= total - 3) [total - 4, total - 3, total - 2, total - 1].forEach(page => pages.add(page))
  if (current > 1) pages.add(current - 1)
  if (current < total) pages.add(current + 1)

  const sorted = [...pages].filter(page => page >= 1 && page <= total).sort((a, b) => a - b)
  const items: PageItem[] = []
  let previous = 0
  for (const page of sorted) {
    if (previous && page - previous === 2) items.push(previous + 1)
    else if (previous && page - previous > 2) items.push('ellipsis')
    items.push(page)
    previous = page
  }
  return items
})

const jumpInput = ref('')

function goTo(target: number) {
  const next = Math.min(totalPages.value, Math.max(1, target))
  if (next === currentPage.value) return
  emit('update:page', next)
}

function jump() {
  const parsed = Number.parseInt(jumpInput.value, 10)
  jumpInput.value = ''
  if (!Number.isFinite(parsed)) return
  goTo(parsed)
}

function changePageSize(event: Event) {
  const size = Number.parseInt((event.target as HTMLSelectElement).value, 10)
  if (Number.isFinite(size) && size !== props.pageSize) emit('update:pageSize', size)
}

function onJumpKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  jump()
}

watch(() => props.page, () => { jumpInput.value = '' })
</script>

<template>
  <nav class="pagination" aria-label="文章分页">
    <p class="pagination-summary">
      共 <strong>{{ total }}</strong> 篇<template v-if="total > 0"> · 第 {{ rangeStart }}–{{ rangeEnd }} 篇</template>
    </p>

    <div v-if="totalPages > 1" class="pagination-pages">
      <button class="page-btn page-btn--icon" type="button" aria-label="第一页" title="第一页" :disabled="currentPage <= 1" @click="goTo(1)">
        <UIcon name="i-lucide-chevrons-left" />
      </button>
      <button class="page-btn page-btn--icon" type="button" aria-label="上一页" title="上一页" :disabled="currentPage <= 1" @click="goTo(currentPage - 1)">
        <UIcon name="i-lucide-chevron-left" />
      </button>

      <template v-for="(item, index) in pageItems" :key="typeof item === 'number' ? item : `ellipsis-${index}`">
        <span v-if="item === 'ellipsis'" class="pagination-ellipsis" aria-hidden="true">…</span>
        <button
          v-else
          class="page-btn"
          type="button"
          :class="{ 'is-active': item === currentPage }"
          :aria-label="`第 ${item} 页`"
          :aria-current="item === currentPage ? 'page' : undefined"
          @click="goTo(item)"
        >
          {{ item }}
        </button>
      </template>

      <button class="page-btn page-btn--icon" type="button" aria-label="下一页" title="下一页" :disabled="currentPage >= totalPages" @click="goTo(currentPage + 1)">
        <UIcon name="i-lucide-chevron-right" />
      </button>
      <button class="page-btn page-btn--icon" type="button" aria-label="最后一页" title="最后一页" :disabled="currentPage >= totalPages" @click="goTo(totalPages)">
        <UIcon name="i-lucide-chevrons-right" />
      </button>
    </div>

    <div class="pagination-tools">
      <label class="page-size">
        <span>每页</span>
        <select :value="pageSize" aria-label="每页显示条数" @change="changePageSize">
          <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
        </select>
        <span>条</span>
      </label>

      <form v-if="totalPages > 1" class="page-jump" @submit.prevent="jump">
        <label for="blog-page-jump">跳至</label>
        <input
          id="blog-page-jump"
          v-model="jumpInput"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          aria-label="跳转页码"
          @keydown="onJumpKeydown"
        >
        <span>页</span>
        <button class="page-btn page-btn--jump" type="submit">确定</button>
      </form>
    </div>
  </nav>
</template>

<style scoped>
.pagination {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  grid-template-areas: "summary pages tools";
  align-items: center;
  gap: 12px 20px;
  margin-top: 34px;
  padding-top: 22px;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 11px;
}

.pagination-summary {
  grid-area: summary;
  margin: 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.pagination-summary strong {
  color: var(--color-text);
  font-weight: 650;
}

.pagination-pages {
  display: flex;
  grid-area: pages;
  align-items: center;
  gap: 6px;
  justify-self: center;
}

.page-btn {
  display: grid;
  min-width: 32px;
  height: 32px;
  padding: 0 9px;
  place-items: center;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background: transparent;
  color: var(--color-text-secondary);
  font: inherit;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: color .15s ease, border-color .15s ease, background .15s ease;
}

.page-btn svg {
  width: 14px;
  height: 14px;
}

.page-btn:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--color-primary) 60%, var(--color-border));
  color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 6%, transparent);
}

.page-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.page-btn:disabled {
  cursor: not-allowed;
  opacity: .32;
}

.page-btn.is-active {
  border-color: color-mix(in srgb, var(--color-primary) 70%, var(--color-border));
  background: color-mix(in srgb, var(--color-primary) 14%, transparent);
  color: var(--color-primary);
  font-weight: 650;
}

.page-btn--icon {
  padding: 0;
}

.page-btn--jump {
  color: var(--color-text);
}

.pagination-ellipsis {
  width: 16px;
  color: var(--color-text-muted);
  font-size: 13px;
  text-align: center;
}

.pagination-tools {
  display: flex;
  grid-area: tools;
  align-items: center;
  justify-content: flex-end;
  justify-self: end;
  flex-wrap: nowrap;
  gap: 14px;
  white-space: nowrap;
}

.page-size {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.page-size select {
  height: 30px;
  padding: 0 22px 0 8px;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background: var(--color-background-secondary);
  color: var(--color-text);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.page-size select:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.page-jump {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.page-jump input {
  width: 52px;
  height: 30px;
  padding: 0 6px;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background: var(--color-background-secondary);
  color: var(--color-text);
  font: inherit;
  font-size: 11px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.page-jump input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

@media (max-width: 1330px) {
  .pagination {
    grid-template-columns: 1fr;
    grid-template-areas:
      "summary"
      "pages"
      "tools";
    justify-items: center;
    gap: 16px;
    margin-top: 28px;
  }

  .pagination-tools {
    justify-content: center;
    justify-self: center;
    flex-wrap: wrap;
  }
}

@media (max-width: 560px) {
  .pagination-pages {
    flex-wrap: wrap;
    justify-content: center;
    gap: 5px;
  }

  .page-btn--icon:first-child,
  .page-btn--icon:last-child {
    display: none;
  }

  .page-btn {
    min-width: 30px;
    height: 30px;
    padding: 0 7px;
  }

  .page-btn--icon {
    padding: 0;
  }

  .pagination-tools {
    gap: 10px;
  }
}
</style>
