<script setup lang="ts">
import type { components } from '@/api/schema'
import { computed } from 'vue'
import { getAnswerError, type AnswerValue } from './questionAnswer'

type Question = components['schemas']['QuestionResponse']

const props = defineProps<{ question: Question; answerId?: number }>()
const value = defineModel<AnswerValue | null>('value')
const multipleValue = computed({
  get: () => (Array.isArray(value.value) ? value.value : []),
  set: (selected: number[]) => {
    value.value = selected
  },
})

const requiredRule = (value: AnswerValue | null | undefined) =>
  getAnswerError(props.question, value, props.answerId) ?? true
</script>

<!-- prettier-ignore -->
<template>
  <v-text-field
    v-if="question.type === 'free_text' || question.type === 'free_number'"
    v-model="value"
    :label="question.title"
    :messages="[question.description ?? '']"
    :rules="[requiredRule]"
    :disabled="!question.isOpen"
    variant="underlined"
  ></v-text-field>
  <v-select
    v-else-if="question.type === 'single'"
    v-model="value"
    :label="question.title"
    :messages="[question.description ?? '']"
    :rules="[requiredRule]"
    :disabled="!question.isOpen"
    variant="underlined"
    :items="question.options"
    :item-value="(option) => option.id"
    :item-title="(option) => option.content"
  ></v-select>
  <v-select
    v-else-if="question.type === 'multiple'"
    v-model="multipleValue"
    :label="question.title"
    :messages="[question.description ?? '']"
    :rules="[requiredRule]"
    :disabled="!question.isOpen"
    variant="underlined"
    multiple
    :items="question.options"
    :item-value="(option) => option.id"
    :item-title="(option) => option.content"
  ></v-select>
</template>
