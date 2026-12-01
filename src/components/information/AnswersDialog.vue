<script setup lang="ts">
import { computed, reactive, ref, watchEffect } from 'vue'
import { useDisplay } from 'vuetify'
import { apiClient } from '@/api/apiClient'
import { qk } from '@/api/queries/keys'
import { useQueries } from '@tanstack/vue-query'
import AnswersDialogContent from './AnswersDialogContent.vue'
import type { components } from '@/api/schema'
const { xs } = useDisplay()

type QuestionGroup = components['schemas']['QuestionGroupResponse']
type Question = components['schemas']['QuestionResponse']
type AnswerResponse = components['schemas']['AnswerResponse']

const props = defineProps<{
  questionGroup: QuestionGroup
}>()

const dialogOpen = ref(false)
const openPanel = ref<number | undefined>(0)

// 与えられた質問に対する回答を回答テキスト別 ID の配列として整形
const mapAnswersByContent = (question: Question, data: AnswerResponse[]) => {
  const byAnswer: Record<string, string[]> = {}

  switch (question.type) {
    case 'single': {
      for (const option of question.options) byAnswer[option.content] = []
      for (const answer of data) {
        if (answer.type !== 'single') continue
        byAnswer[answer.selectedOption.content] ??= []
        byAnswer[answer.selectedOption.content]!.push(answer.userId)
      }
      break
    }
    case 'multiple': {
      for (const option of question.options) byAnswer[option.content] = []
      for (const answer of data) {
        if (answer.type !== 'multiple') continue
        for (const selectedOption of answer.selectedOptions) {
          byAnswer[selectedOption.content] ??= []
          byAnswer[selectedOption.content]!.push(answer.userId)
        }
      }
      break
    }
    case 'free_text': {
      for (const answer of data) {
        if (answer.type !== 'free_text') continue
        byAnswer[answer.content] ??= []
        byAnswer[answer.content]!.push(answer.userId)
      }
      break
    }
    case 'free_number': {
      for (const answer of data) {
        if (answer.type !== 'free_number') continue
        byAnswer[answer.content.toString()] ??= []
        byAnswer[answer.content.toString()]!.push(answer.userId)
      }
      break
    }
  }
  return byAnswer
}

// 設問 ID 別 [回答テキスト別 回答者 ID の配列 の連想配列] の連想配列
const traQIDsByAnswer = reactive<Record<number, Record<string, string[]>>>({})

const publicQuestions = computed(() => {
  return props.questionGroup.questions.filter((q) => q.isPublic)
})

// publicQuestions の順序に従って回答を取得
const answerQueries = useQueries({
  queries: computed(() =>
    publicQuestions.value.map((question) => ({
      queryKey: qk.questions.answers(question.id),
      enabled: dialogOpen.value,
      staleTime: 0,
      queryFn: async () => {
        const { data, error } = await apiClient.GET('/api/questions/{questionId}/answers', {
          params: { path: { questionId: question.id } },
        })
        if (error) throw new Error(`質問の回答の取得に失敗しました: ${error.message}`)
        return data
      },
    })),
  ),
})

watchEffect(() => {
  for (const [index, question] of publicQuestions.value.entries()) {
    const result = answerQueries.value[index]
    if (!result?.data) continue
    traQIDsByAnswer[question.id] = mapAnswersByContent(question, result.data)
  }
})

const closeBtnProps = {
  density: 'comfortable',
  elevation: 0,
  icon: 'mdi-close',
  baseColor: 'transparent',
  class: 'text-secondary',
} as const
</script>

<template>
  <v-dialog
    v-if="publicQuestions.length > 0"
    v-model="dialogOpen"
    :fullscreen="xs"
    :transition="xs ? 'dialog-bottom-transition' : undefined"
    :max-width="xs ? undefined : 800"
  >
    <template #activator="{ props: activatorProps }">
      <div style="display: flex; justify-content: flex-end">
        <div :class="$style.button" v-bind="activatorProps">参加者の回答を見る</div>
      </div>
    </template>

    <template #default="{ isActive }">
      <v-card>
        <div v-if="xs" class="bg-white h-100">
          <div :class="$style.heading">
            <v-btn v-bind="closeBtnProps" @click="isActive.value = false" />
          </div>
          <v-expansion-panels v-model="openPanel" variant="accordion">
            <answers-dialog-content
              v-for="q in publicQuestions"
              :key="q.id"
              :question="q"
              :answers="traQIDsByAnswer[q.id]"
              :is-selected="openPanel === publicQuestions.indexOf(q)"
            />
          </v-expansion-panels>
        </div>
        <div v-else>
          <div :class="$style.heading">
            <v-btn v-bind="closeBtnProps" @click="isActive.value = false" />
          </div>
          <v-expansion-panels v-model="openPanel" variant="accordion">
            <answers-dialog-content
              v-for="q in publicQuestions"
              :key="q.id"
              :question="q"
              :answers="traQIDsByAnswer[q.id]"
              :is-selected="openPanel === publicQuestions.indexOf(q)"
            />
          </v-expansion-panels>
        </div>
      </v-card>
    </template>
  </v-dialog>
</template>

<style module>
.heading {
  display: flex;
  justify-content: flex-end;
  padding: 4px;
}

.button {
  margin-top: 10px;
  font-size: 12px;
  padding: 4px 0px;
  display: inline-block;
  font-weight: 400;
  color: #0066ff;
  cursor: pointer;
}

.content {
  border: 1px solid red;
  margin: 0;
  padding: 0;
  width: 100%;
}
</style>
