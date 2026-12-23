import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { components } from '@/api/schema'
import { apiClient } from '@/api/apiClient'
import { isLoginAttempt } from '@/lib/auth'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/vue-query'
import { qk } from '@/api/queries/keys'

type User = components['schemas']['UserResponse']
type Camp = components['schemas']['CampResponse']

export const useUserStore = defineStore('user', () => {
  const user = ref<User>()
  const queryClient = useQueryClient()

  const initUser = async () => {
    const options = queryOptions({
      queryKey: qk.me.all,
      networkMode: 'always',
      staleTime: 0,
      queryFn: async () => {
        const { data, error } = await apiClient.GET('/api/me')
        if (error) throw new Error(`ユーザー情報の取得に失敗しました: ${error.message}`)
        return data
      },
    })
    const cached = queryClient.getQueryData<User>(qk.me.all)
    // ログイン直後は認証を確認してからループ防止用の目印を消す。
    if (cached !== undefined && !isLoginAttempt()) {
      user.value = cached
      void queryClient
        .query(options)
        .then((data) => (user.value = data))
        .catch(console.error)
      return
    }

    user.value = await queryClient.query(options)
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
  const campsOptions = queryOptions({
    queryKey: qk.camps.lists(),
    networkMode: 'always',
    staleTime: 0,
    retry: false,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/api/camps')
      if (error) throw new Error(`合宿情報の取得に失敗しました: ${error.message}`)
      return data
        .filter((camp) => !camp.isDraft)
        .sort((a, b) => new Date(b.dateStart).getTime() - new Date(a.dateStart).getTime())
    },
  })
  const participantsOptions = (campId: number) =>
    queryOptions({
      queryKey: qk.camps.participants(campId),
      networkMode: 'always',
      staleTime: 0,
      retry: false,
      queryFn: async () => {
        const { data, error } = await apiClient.GET('/api/camps/{campId}/participants', {
          params: { path: { campId } },
        })
        if (error) throw new Error(`合宿参加者情報の取得に失敗しました: ${error.message}`)
        return data
      },
    })

  const camps = useQuery(campsOptions)
  const allCamps = computed(() => camps.data.value ?? [])
  const latestCamp = computed(() => allCamps.value[0])
  const participants = useQuery(
    computed(() => {
      const campId = latestCamp.value?.id
      if (campId === undefined) {
        return { ...participantsOptions(0), queryFn: (): Promise<User[]> => Promise.resolve([]) }
      }
      return participantsOptions(campId)
    }),
  )
  const hasRegistrationError = computed(
    () => !camps.isFetching.value && (camps.isError.value || participants.isError.value),
  )
  const hasRegisteredLatest = computed(() =>
    participants.data.value?.some((user) => user.id === userStore.user.id),
  )

  const refreshCamp = async () => {
    const list = await queryClient.query(campsOptions)
    const latest = list[0]
    if (latest) await queryClient.query(participantsOptions(latest.id))
  }

  // パスパラメータから合宿を取得する関数
  const getCampByDisplayId = (displayId: string) => {
    const camp = allCamps.value.find((camp) => camp.displayId === displayId)
    if (!camp) {
      throw new Error(`合宿が見つかりません: ${displayId}`)
    }
    return camp
  }

  const invalidateRegistration = async (campId: number) => {
    const queryKeys = [qk.camps.participants(campId), qk.camps.dashboard(campId)]
    await Promise.all(queryKeys.map((queryKey) => queryClient.cancelQueries({ queryKey })))
    await Promise.all(queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
  }

  const register = async (campId: number) => {
    const { error } = await apiClient.POST('/api/camps/{campId}/register', {
      params: { path: { campId: campId } },
    })
    if (error) throw new Error(`合宿参加登録に失敗しました: ${error.message}`)

    await invalidateRegistration(campId)
  }

  const unregister = async (campId: number) => {
    const { error } = await apiClient.DELETE('/api/camps/{campId}/register', {
      params: { path: { campId } },
    })
    if (error) throw new Error(`合宿参加取り消しに失敗しました: ${error.message}`)

    await invalidateRegistration(campId)
  }

  // 指定した合宿がユーザーにとって操作可能かどうかを判定
  // ・ユーザーがその合宿に参加している
  // ・合宿が終了していない
  const timeStore = useTimeStore()

  const isOperable = (camp: Camp) => {
    // 最新の合宿かつ登録済みで、かつ終了していない場合のみ操作可能
    if (latestCamp.value?.id !== camp.id) return false
    return hasRegisteredLatest.value === true && !timeStore.isCampEnded(latestCamp.value)
  }

  return {
    refreshCamp,
    hasRegistrationError,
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
