<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { BriefcaseBusiness, ClipboardList, GitBranch, Languages } from '@lucide/vue'
import { useLocale } from './composables/useLocale'

const route = useRoute()
const { locale, t, toggleLocale } = useLocale()

const navItems = computed(() => [
  { to: '/', label: t('案件研判', 'Assessment'), icon: ClipboardList },
  { to: '/system', label: t('处理路径', 'Workflow'), icon: GitBranch },
])

const topics = computed(() => [
  t('欠薪与加班', 'Unpaid wages & overtime'),
  t('合同与解除', 'Contracts & termination'),
  t('工伤与社保', 'Work injury & social insurance'),
  t('仲裁与诉讼', 'Arbitration & litigation'),
])
</script>

<template>
  <a class="skip-link" href="#main-content">{{ t('跳至主要内容', 'Skip to main content') }}</a>
  <div class="labor-app">
    <header class="labor-header">
      <router-link to="/" class="labor-brand" :aria-label="t('LawHelper 首页', 'LawHelper home')">
        <span class="brand-mark" aria-hidden="true"><BriefcaseBusiness :size="23" /></span>
        <span class="brand-copy">
          <strong>LawHelper</strong>
          <small>EMPLOYMENT LAW DESK</small>
        </span>
      </router-link>

      <nav class="top-navigation" :aria-label="t('主导航', 'Main navigation')">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          :aria-current="route.path === item.to ? 'page' : undefined"
        >
          <component :is="item.icon" :size="17" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </router-link>
      </nav>

      <button
        type="button"
        class="lang-toggle"
        :aria-label="t('切换到英文界面', 'Switch to Chinese')"
        @click="toggleLocale"
      >
        <Languages :size="16" aria-hidden="true" />
        <span>{{ locale === 'en' ? '中文' : 'English' }}</span>
      </button>
    </header>

    <div class="topic-strip" :aria-label="t('劳动法专题范围', 'Employment law topics')">
      <strong>{{ t('劳动法服务范围', 'Coverage') }}</strong>
      <span>{{ topics.join(' · ') }}</span>
    </div>

    <main id="main-content" class="labor-main" tabindex="-1"><router-view /></main>
  </div>
</template>
