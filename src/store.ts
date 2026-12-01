import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { components } from '@/api/schema'
import { apiClient } from '@/api/apiClient'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/vue-query'
import { qk } from '@/api/queries/keys'

type User = components['schemas']['UserResponse']
type Camp = components['schemas']['CampResponse']

export const useUserStore = defineStore('user', () => {
  const user = ref<User>()
  const queryClient = useQueryClient()

  const initUser = async () => {
    const data = await queryClient.ensureQueryData({
      queryKey: qk.me.all,
      queryFn: async () => {
        const { data, error, response } = await apiClient.GET('/api/me', {
          redirect: 'manual',
        })

        // Temporary Redirect の場合、手動でリダイレクト処理を行う
        if (response.type === 'opaqueredirect') {
          if (import.meta.env.DEV) {
            // 開発環境の場合、/login にリダイレクトしても traQ 認証が挟まるわけではない
            // 無限ループしてしまうので、Cookie が適切に設定されているかどうかの確認を求め、
            // ここでアプリケーションを終了する
            alert(
              [
                '開発環境から Staging / Production API へのアクセスを試み、ログインに失敗しました。',
                'Cookie が環境変数として正しく設定されていないか、古すぎる可能性があります。',
              ].join(''),
            )
            return new Promise<never>(() => {
              // アプリの初期化を中断
            })
          }

          window.location.href = '/login'
          return new Promise<never>(() => {
            // ユーザーにエラー表示をさせないよう、解決しない Promise を返す
          })
        }

        if (error) throw new Error(`ユーザー情報の取得に失敗しました: ${error.message}`)
        return data
      },
      staleTime: 0,
      gcTime: Infinity,
      revalidateIfStale: true,
    })
    user.value = data
  }

  return {
    initUser,
    user: computed(() => {
      if (!user.value) {
        throw new Error('ユーザー情報が初期化されていません')
      }
      return user.value
    }),
  }
})

export const useCampStore = defineStore('camp', () => {
  const queryClient = useQueryClient()
  const userStore = useUserStore()
  const isInitialized = ref(false)

  const campsQueryOptions = queryOptions({
    queryKey: qk.camps.lists(),
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/api/camps')
      if (error) throw new Error(`合宿情報の取得に失敗しました: ${error.message}`)
      return data
        .filter((camp) => !camp.isDraft)
        .sort((a, b) => new Date(b.dateStart).getTime() - new Date(a.dateStart).getTime())
    },
  })
  const { data: camps } = useQuery({ ...campsQueryOptions, enabled: isInitialized })
  const allCamps = computed(() => camps.value ?? [])
  const latestCamp = computed(() => allCamps.value[0])

  const participantsQueryOptions = (campId: number) =>
    queryOptions({
      queryKey: qk.camps.participants(campId),
      staleTime: 0,
      queryFn: async () => {
        const { data, error } = await apiClient.GET('/api/camps/{campId}/participants', {
          params: { path: { campId } },
        })
        if (error) throw new Error(`合宿参加者情報の取得に失敗しました: ${error.message}`)
        return data
      },
    })
  const { data: participants } = useQuery(
    computed(() => ({
      ...participantsQueryOptions(latestCamp.value?.id ?? 0),
      enabled: isInitialized.value && latestCamp.value !== undefined,
    })),
  )
  const hasRegisteredLatest = computed(
    () => participants.value?.some((user) => user.id === userStore.user.id) ?? false,
  )

  const initCamp = async () => {
    isInitialized.value = true
    const camps = await queryClient.ensureQueryData(campsQueryOptions)
    const latest = camps[0]
    if (!latest) throw new Error('表示可能な合宿がありません')

    await queryClient.ensureQueryData(participantsQueryOptions(latest.id))
  }

  // パスパラメータから合宿を取得する関数
  const getCampByDisplayId = (displayId: string) => {
    const camp = allCamps.value.find((camp) => camp.displayId === displayId)
    if (!camp) {
      throw new Error(`合宿が見つかりません: ${displayId}`)
    }
    return camp
  }

  const register = async (campId: number) => {
    const { error } = await apiClient.POST('/api/camps/{campId}/register', {
      params: { path: { campId: campId } },
    })
    if (error) throw new Error(`合宿参加登録に失敗しました: ${error.message}`)

    // 参加登録後は参加者リストのキャッシュに自分を追加
    const participantsKey = qk.camps.participants(campId)
    await queryClient.cancelQueries({ queryKey: participantsKey, exact: true })
    queryClient.setQueryData<User[]>(participantsKey, (participants = []) => {
      if (participants.some((participant) => participant.id === userStore.user.id)) {
        return participants
      }
      return [...participants, userStore.user]
    })
  }

  const unregister = async (campId: number) => {
    const { error } = await apiClient.DELETE('/api/camps/{campId}/register', {
      params: { path: { campId } },
    })
    if (error) throw new Error(`合宿参加取り消しに失敗しました: ${error.message}`)

    // 参加取り消し後は参加者リストのキャッシュから自分を除外
    const participantsKey = qk.camps.participants(campId)
    await queryClient.cancelQueries({ queryKey: participantsKey, exact: true })
    queryClient.setQueryData<User[]>(participantsKey, (participants) =>
      participants?.filter((participant) => participant.id !== userStore.user.id),
    )
  }

  // 指定した合宿がユーザーにとって操作可能かどうかを判定
  // ・ユーザーがその合宿に参加している
  // ・合宿が終了していない
  const timeStore = useTimeStore()

  const isOperable = (camp: Camp) => {
    // 最新の合宿かつ登録済みで、かつ終了していない場合のみ操作可能
    if (latestCamp.value?.id !== camp.id) return false
    return hasRegisteredLatest.value && !timeStore.isCampEnded(camp)
  }

  return {
    initCamp,
    getCampByDisplayId,
    latestCamp: computed(() => {
      // latestCamp が初期化されていない場合、外から latestCamp を呼び出した瞬間にエラーが生じる
      if (!latestCamp.value) {
        throw new Error('最新の合宿情報が初期化されていません')
      }
      return latestCamp.value
    }),
    allCamps,
    hasRegisteredLatest,
    register,
    unregister,
    isOperable,
  }
})

export const useTimeStore = defineStore('time', () => {
  const currentTime = ref(new Date())

  const updateTime = () => {
    currentTime.value = new Date()
    requestAnimationFrame(updateTime)
  }

  updateTime() // 呼び出されて即座に現在時刻の更新を開始

  const isCampEnded = (camp: Camp) => {
    // すでに終わっている → 閲覧可能
    const endDate = new Date(camp.dateEnd)
    endDate.setDate(endDate.getDate() + 1)
    return currentTime.value > endDate
  }

  return {
    currentTime: computed(() => currentTime.value),
    isCampEnded,
  }
})
