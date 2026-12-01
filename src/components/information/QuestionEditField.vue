<script setup lang="ts">
import type { components } from '@/api/schema'
import { getAnswerError, type AnswerValue } from './questionAnswer'

type Question = components['schemas']['QuestionResponse']

const props = defineProps<{ question: Question; hasSavedAnswer: boolean }>()
const value = defineModel<AnswerValue | null>('value')

const answerRule = (value: AnswerValue | null | undefined) =>
  getAnswerError(props.question, value, props.hasSavedAnswer) ?? true
</script>

<!-- prettier-ignore -->
<template>
  <v-text-field
    v-if="question.type === 'free_text'"
    v-model="(value as string)"
    :label="question.title"
    :messages="[question.description ?? '']"
    :rules="[answerRule]"
    :disabled="!question.isOpen"
    variant="underlined"
  ></v-text-field>
  <v-number-input
    v-if="question.type === 'free_number'"
    v-model="(value as number)"
    :label="question.title"
    :messages="[question.description ?? '']"
    :rules="[answerRule]"
    :disabled="!question.isOpen"
    variant="underlined"
    control-variant="hidden"
  ></v-number-input>
  <v-select
    v-if="question.type === 'single'"
    v-model="(value as number)"
    :label="question.title"
    :messages="[question.description ?? '']"
    :rules="[answerRule]"
    :disabled="!question.isOpen"
    variant="underlined"
    :items="question.options"
    :item-value="(option) => option.id"
    :item-title="(option) => option.content"
  ></v-select>
  <v-select
    v-if="question.type === 'multiple'"
    v-model="(value as number[])"
    :label="question.title"
    :messages="[question.description ?? '']"
    :rules="[answerRule]"
    :disabled="!question.isOpen"
    variant="underlined"
    multiple
    :items="question.options"
    :item-value="(option) => option.id"
    :item-title="(option) => option.content"
  ></v-select>
</template>
