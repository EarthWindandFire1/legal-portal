import { watch } from 'vue'
import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'
import { useLocale } from './composables/useLocale'

const { locale, t } = useLocale()

const router = createRouter({
  history: import.meta.env.VITE_GITHUB_PAGES === 'true'
    ? createWebHashHistory(import.meta.env.BASE_URL)
    : createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'workspace', component: () => import('./views/HomeView.vue') },
    { path: '/system', name: 'system', component: () => import('./views/SystemView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

function updateTitle(name: unknown): void {
  const labels: Record<string, string> = {
    workspace: t('劳动争议案件研判', 'Labor Dispute Case Assessment'),
    system: t('劳动争议处理路径', 'Labor Dispute Workflow'),
  }
  document.title = `${labels[String(name)] ?? t('劳动法助手', 'Employment Law Assistant')}｜LawHelper`
}

router.afterEach((to) => updateTitle(to.name))
watch(locale, () => updateTitle(router.currentRoute.value.name))

export default router
