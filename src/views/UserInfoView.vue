<script setup lang="ts">
import { MasonryWall } from '@yeger/vue-masonry-wall'
import PaymentInfo from '@/components/information/PaymentInfo.vue'
import RoomInfo from '@/components/information/RoomInfo.vue'
import { apiClient } from '@/api/apiClient'
import { computed } from 'vue'
import { useCampStore } from '@/store'
import { useRoute } from 'vue-router'
import type { components } from '@/api/schema'
import QuestionGroupPanel from '@/components/information/QuestionGroupPanel.vue'
import RegisterCampButton from '@/components/information/RegisterCampButton.vue'
import UnregisterCampButton from '@/components/information/UnregisterCampButton.vue'
import { useQuery } from '@tanstack/vue-query'
import { qk } from '@/api/queries/keys'

type QuestionGroup = components['schemas']['QuestionGroupResponse'][]
type Dashboard = components['schemas']['DashboardResponse']

const campStore = useCampStore()
const route = useRoute()

const displayCamp = campStore.getCampByDisplayId(route.params.campname as string)

const isRegistered = computed(() => campStore.hasRegisteredLatest)

// 質問グループ一覧
const { data: questionGroups } = useQuery<QuestionGroup, Error>({
  queryKey: qk.camps.questionGroups(displayCamp.id),
  queryFn: async () => {
    const { data, error } = await apiClient.GET('/api/camps/{campId}/question-groups', {
      params: { path: { campId: displayCamp.id } },
    })
    if (error) throw new Error(`質問グループ情報の取得に失敗しました: ${error.message}`)
    return data
  },
})

// ダッシュボード（支払い/部屋情報）
const {
  data: dashboard,
  isPending: isPendingDashboard,
  isFetching: isFetchingDashboard,
} = useQuery<Dashboard | null, Error>({
  queryKey: qk.camps.dashboard(displayCamp.id),
  queryFn: async () => {
    const { data, error, response } = await apiClient.GET('/api/camps/{campId}/me', {
      params: { path: { campId: displayCamp.id } },
    })
    // 404 は未参加を表すため、成功扱いで空のダッシュボードを返す。
    if (response.status === 404) return null
    if (error) throw new Error(`ダッシュボード情報の取得に失敗しました: ${error.message}`)
    return data
  },
})

// PaymentInfoに読み込み状態を渡す
const isReady = computed(() => !(isPendingDashboard.value || isFetchingDashboard.value))

// 参加登録が可能な状態かどうかを判定
const isRegisteredOpen = computed(() => {
  const latest = campStore.allCamps[0]
  return latest?.id === displayCamp.id && latest.isRegistrationOpen
})
const retryRegistration = () => campStore.refreshCamp().catch(console.error)
</script>

<template>
  <div v-if="questionGroups" :class="$style.container">
    <div v-if="isRegisteredOpen">
      <unregister-camp-button v-if="isRegistered" :camp-id="displayCamp.id" />
      <register-camp-button v-else-if="isRegistered === false" :camp-id="displayCamp.id" />
      <v-alert
        v-else-if="campStore.hasRegistrationError"
        type="warning"
        :class="$style.registrationAlert"
      >
        参加状況を確認できませんでした。
        <template #append>
          <v-btn variant="text" @click="retryRegistration">再試行</v-btn>
        </template>
      </v-alert>
      <div v-else :class="$style.registrationLoading">
        <div :class="$style.hiddenCard" inert aria-hidden="true">
          <register-camp-button :camp-id="displayCamp.id" />
        </div>
        <div :class="$style.loadingSpinner">
          <v-progress-circular
            indeterminate
            color="primary"
            size="32"
            aria-label="参加状況を確認中"
          />
        </div>
      </div>
    </div>
    <room-info v-if="dashboard?.room" :room="dashboard?.room" />
    <payment-info v-else :is-ready="isReady" :payment="dashboard?.payment" />
    <div :class="$style.heading">合宿オプション</div>
    <div :class="$style.questionGroups">
      <masonry-wall :items="questionGroups" :column-width="300" :gap="16">
        <template #default="{ item: questionGroup }">
          <question-group-panel :question-group="questionGroup" :camp="displayCamp" />
        </template>
      </masonry-wall>
    </div>
  </div>
</template>

<style module>
.registrationAlert :global(.v-alert__prepend),
.registrationAlert :global(.v-alert__append) {
  align-self: center;
}

.registrationLoading {
  position: relative;
  display: flow-root;
}

.hiddenCard {
  visibility: hidden;
  display: flow-root;
}

.loadingSpinner {
  position: absolute;
  inset: 24px 0 16px;
  display: grid;
  place-items: center;
}

.heading {
  font-size: 16px;
  font-weight: bold;
  margin-bottom: 20px;
  letter-spacing: 0.1em;
  margin-right: -0.1em;
  text-align: center;
}

.questionGroups {
  width: calc(100% + 8px);
  position: relative;
  left: 50%;
  transform: translateX(-50%);
}

.container {
  height: 100%;
  width: 100%;
  margin: auto;
  max-width: 800px;
  box-sizing: border-box;
  position: relative;
  padding: 16px 16px 80px 16px;
}
</style>
