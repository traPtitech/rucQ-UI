import type { components } from '@/api/schema'

type Question = components['schemas']['QuestionResponse']

export type AnswerValue = string | number | number[]
export type AnswerData = { id?: number; value: AnswerValue | null }

export const parseNumberAnswer = (value: string): number | undefined => {
  const text = value.trim()
  if (text === '') return
  const number = Number(text)
  if (Number.isFinite(number)) return number
}

export const getAnswerError = (
  question: Question,
  value: AnswerValue | null | undefined,
  answerId: number | undefined,
) => {
  if (!question.isOpen) return

  const isBlankText =
    (question.type === 'free_text' || question.type === 'free_number') &&
    typeof value === 'string' &&
    value.trim() === ''
  const isBlankMultiple = question.type === 'multiple' && Array.isArray(value) && value.length === 0
  if (value === undefined || value === null || isBlankText || isBlankMultiple) {
    if (question.isRequired) return '必須項目です'
    if (question.type === 'free_number' && answerId !== undefined)
      return '保存済みの数値は空欄に戻せません。数値を入力してください'
  } else if (
    question.type === 'free_number' &&
    (typeof value !== 'string' || parseNumberAnswer(value) === undefined)
  ) {
    return '数値を入力してください'
  }
}
