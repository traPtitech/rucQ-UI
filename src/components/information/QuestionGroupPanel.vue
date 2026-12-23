<script setup lang="ts">
import type { components } from '@/api/schema'
import { apiClient } from '@/api/apiClient'
import { ref, computed, watch, onMounted, reactive, toRaw } from 'vue'
import { useCampStore } from '@/store'
import QuestionGroupEditor from '@/components/information/QuestionGroupEditor.vue'
import QuestionGroupViewer from '@/components/information/QuestionGroupViewer.vue'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { qk } from '@/api/queries/keys'
import {
  getAnswerError,
  parseNumberAnswer,
  type AnswerData,
  type AnswerValue,
} from './questionAnswer'

type QuestionGroup = components['schemas']['QuestionGroupResponse']
type Question = components['schemas']['QuestionResponse']
type Camp = components['schemas']['CampResponse']
type AnswerRequest = components['schemas']['AnswerRequest']

const queryClient = useQueryClient()

const props = defineProps<{
  questionGroup: QuestionGroup
  camp: Camp
}>()

const campStore = useCampStore()

const inEditMode = ref(false) // 編集モードであるか
const isAnswered = ref(false) // すでに一度回答を送信したことがあるか
const isReady = ref(false) // 質問のデータが読み込まれたか

// 表示中の合宿が（未来の合宿かつ参加登録済みであるかの意味で）編集可能かどうか
const isOperable = computed(() => campStore.isOperable(props.camp))

const getMyAnswers = async () => {
  // クエリキーを定義し、fetchQuery で取得
  const key = qk.me.questionGroupAnswers(props.questionGroup.id)
  const data = await queryClient.fetchQuery({
    queryKey: key,
    networkMode: 'always',
    queryFn: async () => {
      const { data, error } = await apiClient.GET(
        '/api/me/question-groups/{questionGroupId}/answers',
        {
          params: { path: { questionGroupId: props.questionGroup.id } },
        },
      )
      if (error) throw new Error(`自分の回答の取得に失敗しました: ${error.message}`)
      return data
    },
  })
  return data
}

const answersMap = reactive<Record<number, AnswerData>>({})
const originalMap = reactive<Record<number, AnswerData>>({})

// getMyAnswers の結果をリアクティブ変数 answersMap に格納する
const applyAnswers = (myAnswers: Awaited<ReturnType<typeof getMyAnswers>>) => {
  isAnswered.value = myAnswers.length > 0
  for (const question of props.questionGroup.questions) {
    switch (question.type) {
      case 'free_text':
      case 'free_number':
        answersMap[question.id] = { value: null }
        break
      case 'single':
        answersMap[question.id] = { value: null } // 初期化
        break
      case 'multiple':
        answersMap[question.id] = { value: [] } // 空配列で初期化
        break
    }
  }

  for (const answer of myAnswers) {
    switch (answer.type) {
      case 'free_text': {
        answersMap[answer.questionId] = { id: answer.id, value: answer.content }
        break
      }
      case 'free_number': {
        answersMap[answer.questionId] = { id: answer.id, value: String(answer.content) }
        break
      }
      case 'single': {
        answersMap[answer.questionId] = { id: answer.id, value: answer.selectedOption.id }
        break
      }
      case 'multiple': {
        answersMap[answer.questionId] = {
          id: answer.id,
          value: answer.selectedOptions.map((option) => option.id),
        }
        break
      }
    }
  }

  // originalMap にディープコピーを追加
  Object.assign(originalMap, structuredClone(toRaw(answersMap)))

  isReady.value = true
}

const answersCurrent = ref(false)
const answersFailed = ref(false)
const refreshAnswersMap = async () => {
  answersCurrent.value = false
  const cached = queryClient.getQueryData<Awaited<ReturnType<typeof getMyAnswers>>>(
    qk.me.questionGroupAnswers(props.questionGroup.id),
  )
  if (cached) applyAnswers(cached)
  answersFailed.value = false
  try {
    applyAnswers(await getMyAnswers())
    answersCurrent.value = true
  } catch (error) {
    console.error(error)
    answersFailed.value = true
  }
}

// 質問配列を 1 列 / 2 列ユニットに整形する
const getQuestionUnits = (questions: Question[]): { size: 1 | 2; questions: Question[] }[] => {
  const units: { size: 1 | 2; questions: Question[] }[] = []
  for (const question of questions) {
    if (question.type === 'free_text' || question.type === 'multiple') {
      units.push({ size: 2, questions: [question] })
    } else {
      if (units.length === 0 || units.at(-1)!.size === 2) {
        units.push({ size: 1, questions: [question] })
      } else {
        units.at(-1)!.questions.push(question)
      }
    }
  }

  // size 1 のユニットが奇数個のときは最後の 1 つを 2 列にして余白を埋める
  for (let i = units.length - 1; i >= 0; i--) {
    const unit = units[i]!
    if (unit.size === 1 && unit.questions.length % 2 === 1) {
      const q = unit.questions.pop()!
      units.splice(i + 1, 0, { size: 2, questions: [q] })
      if (unit.questions.length === 0) units.splice(i, 1)
    }
  }

  return units
}

// すべての質問に適切な回答が与えられているか
const allChecked = computed(() =>
  props.questionGroup.questions.every((question) => {
    const answer = answersMap[question.id]
    return getAnswerError(question, answer?.value, answer?.id) === undefined
  }),
)

// 回答受付中の質問が 1 つ以上存在するか。もし false ならばそもそも編集モードに入れない
const isEditable = computed(
  () =>
    answersCurrent.value && isOperable.value && props.questionGroup.questions.some((q) => q.isOpen),
)

// 回答が変更されたかどうかを判定
const isAnswerChanged = (questionId: number) => {
  const current = answersMap[questionId]!.value
  const original = originalMap[questionId]!.value

  if (Array.isArray(current) && Array.isArray(original)) {
    return (
      current.length !== original.length ||
      current.some((value, index) => value !== original[index])
    )
  }
  return current !== original
}

// 編集を終了
const quitEditMode = async () => {
  inEditMode.value = false
  await refreshAnswersMap()
}

// 回答の更新
const getAnswerBody = (question: Question, value: AnswerValue): AnswerRequest | undefined => {
  switch (question.type) {
    case 'free_text':
      if (typeof value === 'string') {
        return { questionId: question.id, type: question.type, content: value }
      }
      break
    case 'free_number': {
      const content = typeof value === 'string' ? parseNumberAnswer(value) : undefined
      if (content !== undefined) {
        return { questionId: question.id, type: question.type, content }
      }
      break
    }
    case 'single':
      if (typeof value === 'number') {
        return { questionId: question.id, type: question.type, optionId: value }
      }
      break
    case 'multiple':
      if (Array.isArray(value)) {
        return { questionId: question.id, type: question.type, optionIds: value }
      }
      break
  }
}

// 回答の更新, 任意回答は未入力の場合送信しないようにする
const saveAnswersMutation = useMutation({
  mutationFn: async () => {
    if (isAnswered.value) {
      // 保存済みの回答は変更があればputで更新
      const updates = props.questionGroup.questions.filter((question) => {
        const answer = answersMap[question.id]
        return answer?.id !== undefined && isAnswerChanged(question.id)
      })

      await Promise.all(
        updates.map(async (question) => {
          const answer = answersMap[question.id]!
          if (!question.isOpen || answer.value === null) return

          const body = getAnswerBody(question, answer.value)
          if (!body) return

          const { error } = await apiClient.PUT('/api/answers/{answerId}', {
            params: { path: { answerId: answer.id! } },
            body,
          })
          if (error) throw new Error(`回答の更新に失敗しました: ${error.message}`)
        }),
      )
    }

    // 回答IDのない新しい回答をpost
    const newAnswers = props.questionGroup.questions.flatMap((question) => {
      const answer = answersMap[question.id]
      if (!question.isOpen || !answer || answer.id !== undefined || answer.value === null) return []

      const body = getAnswerBody(question, answer.value)
      if (!body) return []

      // 空欄の任意回答は送信対象から除く
      const isOptionalBlank =
        !question.isRequired &&
        (answer.value === '' || (Array.isArray(answer.value) && answer.value.length === 0))
      return isOptionalBlank ? [] : [body]
    })

    if (newAnswers.length > 0) {
      const { error } = await apiClient.POST('/api/question-groups/{questionGroupId}/answers', {
        params: { path: { questionGroupId: props.questionGroup.id } },
        body: newAnswers,
      })
      if (error) throw new Error(`回答の送信に失敗しました: ${error.message}`)
    }
  },
  onSuccess: async () => {
    // 回答を保存した後は必ず最新データを取得するために invalidate
    await queryClient.invalidateQueries({
      queryKey: qk.me.questionGroupAnswers(props.questionGroup.id),
    })
    await queryClient.invalidateQueries({
      queryKey: qk.camps.activities(props.camp.id),
    })
    // 質問グループに含まれる全質問の回答データも無効化し、AnswersDialog に反映
    for (const question of props.questionGroup.questions) {
      await queryClient.invalidateQueries({
        queryKey: qk.questions.answers(question.id),
      })
    }
    await quitEditMode()
  },
})

onMounted(refreshAnswersMap)
watch(isEditable, (editable) => {
  if (!editable) inEditMode.value = false
  else if (!isAnswered.value) inEditMode.value = true
})
</script>

<template>
  <v-alert v-if="answersFailed" type="warning">
    回答を更新できませんでした。
    <v-btn variant="text" @click="refreshAnswersMap">再試行</v-btn>
  </v-alert>
  <v-alert v-if="saveAnswersMutation.isError.value" type="error">
    回答を保存できませんでした。通信状況を確認し、もう一度保存してください。
  </v-alert>
  <question-group-editor
    v-if="inEditMode"
    :question-group="props.questionGroup"
    :answers-map="answersMap"
    :all-checked="allChecked"
    :saving="saveAnswersMutation.isPending.value"
    :is-answered="isAnswered"
    :get-question-units="getQuestionUnits"
    @update:answer="({ questionId, value }) => (answersMap[questionId]!.value = value)"
    @save="saveAnswersMutation.mutate()"
    @close="quitEditMode"
  />
  <question-group-viewer
    v-else
    :question-group="props.questionGroup"
    :answers-map="answersMap"
    :is-ready="isReady"
    :is-editable="isEditable"
    :get-question-units="getQuestionUnits"
    @edit="inEditMode = true"
  />
</template>
