<script setup lang="ts">
import type { components } from '@/api/schema'
import { computed } from 'vue'

type Question = components['schemas']['QuestionResponse']

const props = defineProps<{
  question: Question
  value: string | number | number[] | undefined
  isReady: boolean
}>()

// isReady が false のうちは仮の要素を表示し、true になった瞬間に切り替える
// 初回読み込み時の v-label の移動アニメーションを発生させないようにするため

const displayValue = computed(() => {
  const { question, value } = props
  if (value === undefined) return ''

  switch (question.type) {
    case 'free_text':
      return typeof value === 'string' ? value : ''
    case 'free_number':
      return typeof value === 'number' ? String(value) : ''
    case 'single':
      return question.options.find((option) => option.id === value)?.content ?? ''
    case 'multiple':
      if (!Array.isArray(value)) return ''
      return question.options
        .filter((option) => value.includes(option.id))
        .map((option) => option.content)
        .join(', ')
    default:
      return ''
  }
})
</script>

<template>
  <div v-if="isReady">
    <v-text-field
      :key="props.question.id"
      :label="props.question.title"
      variant="underlined"
      :model-value="displayValue"
      disabled
      :class="$style.showAnswer"
    ></v-text-field>
  </div>
  <div v-else>
    <v-text-field
      :key="props.question.id"
      :label="props.question.title"
      variant="underlined"
      disabled
      :class="$style.hideAnswer"
    ></v-text-field>
  </div>
</template>

<style module>
.showAnswer :global(.v-field) {
  opacity: 1;
}

.hideAnswer :global(.v-field) {
  opacity: 0;
}
</style>
