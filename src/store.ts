import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { components } from '@/api/schema'
import { apiClient } from '@/api/apiClient'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { qk } from '@/api/queries/keys'

type User = components['schemas']['UserResponse']
type Camp = components['schemas']['CampResponse']

export const useUserStore = defineStore('user', () => {
  const user = ref<User>()
  const queryClient = useQueryClient()

  const initUser = async () => {
    const cached = queryClient.getQueryData<User>(qk.me.all)
    try {
      const currentUser = await queryClient.fetchQuery({
        queryKey: qk.me.all,
        networkMode: 'always',
        staleTime: 0,
        queryFn: async () => {
          const { data, error } = await apiClient.GET('/api/me', { cache: 'no-cache' })
          if (error) throw new Error(`ユーザー情報の取得に失敗しました: ${error.message}`)
          return data
        },
      })
      user.value = currentUser
      if (cached?.id !== currentUser.id) {
        // 別アカウントの回答やダッシュボードを表示しない。
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[0] !== 'me' || query.queryKey.length > 1,
        })
      }
    } catch (error) {
      // 通信できない場合のみ、キャッシュを使って閲覧を続ける。
      if (!(error instanceof TypeError) || !cached || location.pathname === '/login') throw error
      user.value = cached
    }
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
  // 取得タイミングは初期化処理で制御し、画面はキャッシュの変更に追従する。
  const camps = useQuery<Camp[]>({ queryKey: qk.camps.lists(), enabled: false })
  const allCamps = computed(() => camps.data.value ?? [])
  const latestCamp = computed(() => allCamps.value[0])
  const participants = useQuery<User[]>({
    queryKey: computed(() => qk.camps.participants(latestCamp.value?.id ?? 0)),
    enabled: false,
  })
  const registrationState = ref<'checking' | 'ready' | 'error'>('checking')
  const hasRegisteredLatest = computed(
    () =>
      registrationState.value === 'ready' &&
      !!participants.data.value?.some((user) => user.id === userStore.user.id),
  )

  const refreshCamp = async () => {
    registrationState.value = 'checking'
    try {
      const list = await queryClient.fetchQuery({
        networkMode: 'always',
        staleTime: 0,
        queryKey: qk.camps.lists(),
        queryFn: async () => {
          const { data, error } = await apiClient.GET('/api/camps', { cache: 'no-cache' })
          if (error) throw new Error(`合宿情報の取得に失敗しました: ${error.message}`)
          return data
            .filter((camp) => !camp.isDraft)
            .sort((a, b) => new Date(b.dateStart).getTime() - new Date(a.dateStart).getTime())
        },
      })
      const latest = list[0]
      if (latest) {
        await queryClient.fetchQuery({
          networkMode: 'always',
          staleTime: 0,
          queryKey: qk.camps.participants(latest.id),
          queryFn: async () => {
            const { data, error } = await apiClient.GET('/api/camps/{campId}/participants', {
              cache: 'no-cache',
              params: { path: { campId: latest.id } },
            })
            if (error) throw new Error(`合宿参加者情報の取得に失敗しました: ${error.message}`)
            return data
          },
        })
      }
      registrationState.value = 'ready'
    } catch (error) {
      registrationState.value = 'error'
      throw error
    }
  }

  // パスパラメータから合宿を取得する関数
  const getCampByDisplayId = (displayId: string) => {
    const camp = allCamps.value.find((camp) => camp.displayId === displayId)
    if (!camp) {
      throw new Error(`合宿が見つかりません: ${displayId}`)
    }
    return camp
  }

  const checkRegistrationTarget = (campId: number) => {
    const latest = latestCamp.value
    if (
      latest?.id !== campId ||
      !latest.isRegistrationOpen ||
      registrationState.value !== 'ready'
    ) {
      throw new Error('参加登録の対象を確認できませんでした。')
    }
  }

  const register = async (campId: number) => {
    checkRegistrationTarget(campId)
    const { error } = await apiClient.POST('/api/camps/{campId}/register', {
      params: { path: { campId: campId } },
    })
    if (error) throw new Error(`合宿参加登録に失敗しました: ${error.message}`)

    // 参加登録後は参加者リストのキャッシュに自分を追加
    const participantsKey = qk.camps.participants(campId)
    queryClient.setQueryData<User[]>(participantsKey, (participants) => {
      if (!participants) return participants
      if (participants.some((participant) => participant.id === userStore.user.id)) {
        return participants
      }
      return [...participants, userStore.user]
    })
    await queryClient.invalidateQueries({ queryKey: qk.camps.dashboard(campId) })
  }

  const unregister = async (campId: number) => {
    checkRegistrationTarget(campId)
    const { error } = await apiClient.DELETE('/api/camps/{campId}/register', {
      params: { path: { campId } },
    })
    if (error) throw new Error(`合宿参加取り消しに失敗しました: ${error.message}`)

    // 参加取り消し後は参加者リストのキャッシュから自分を除外
    const participantsKey = qk.camps.participants(campId)
    queryClient.setQueryData<User[]>(participantsKey, (participants) =>
      participants?.filter((participant) => participant.id !== userStore.user.id),
    )
    await queryClient.invalidateQueries({ queryKey: qk.camps.dashboard(campId) })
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
    refreshCamp,
    registrationState,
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
