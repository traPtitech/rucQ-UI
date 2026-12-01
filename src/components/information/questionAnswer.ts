import type { components } from '@/api/schema'

type Question = components['schemas']['QuestionResponse']

export type AnswerValue = string | number | number[]

export const getAnswerError = (
  question: Question,
  value: AnswerValue | null | undefined,
  hasSavedAnswer: boolean,
) => {
  if (!question.isOpen || (value !== undefined && value !== null)) return
  if (question.isRequired) return '必須項目です'
  if (hasSavedAnswer) return '保存済みの回答は空欄に変更できません'
}
