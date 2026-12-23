import { createRouter, createWebHistory } from 'vue-router'
import { useCampStore, useTimeStore } from '@/store'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: () => import('@/views/TopView.vue'),
    },
    {
      path: '/:campname/rollcall/:rollcallId',
      name: '点呼',
      component: () => import('@/views/RollCallView.vue'),
    },
    {
      path: '/:campname',
      component: () => import('@/layouts/CampLayout.vue'),
      children: [
        {
          path: '',
          name: '合宿のしおり',
          component: () => import('@/views/GuidebookView.vue'),
        },
        {
          path: 'schedule',
          name: 'スケジュール',
          component: () => import('@/views/ScheduleView.vue'),
        },
        {
          path: 'info',
          name: 'ユーザー情報',
          component: () => import('@/views/UserInfoView.vue'),
        },
        {
          path: 'rooms',
          name: '部屋情報',
          component: () => import('@/views/RoomInfoView.vue'),
        },
        {
          path: 'activities',
          name: 'アクティビティ',
          component: () => import('@/views/ActivityView.vue'),
        },
      ],
    },
    {
      path: '/:path(.*)*',
      name: 'NotFoundView',
      component: () => import('@/views/NotFoundView.vue'),
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

// ナビゲーションガード
router.beforeEach((to) => {
  if (to.path !== '/' || to.query.back === 'true') return
  const latestCamp = useCampStore().allCamps[0]
  if (latestCamp && !useTimeStore().isCampEnded(latestCamp)) {
    return `/${latestCamp.displayId}`
  }
})

// ナビゲーション完了後に URL を綺麗にする
router.afterEach((to) => {
  // トップページで back=true クエリパラメータがある場合、URL を綺麗にする
  if (to.path === '/' && to.query.back === 'true') {
    window.history.replaceState({}, '', '/')
  }
})

export default router
