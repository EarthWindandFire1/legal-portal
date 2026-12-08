<script setup lang="ts">
import {
  BrainCircuit, Database, GitBranch, History, MessageSquareMore,
  Search, ShieldCheck, Sparkles,
} from '@lucide/vue'
import { computed } from 'vue'
import { useLocale } from '../composables/useLocale'

const { t } = useLocale()

const stages = computed(() => [
  { icon: MessageSquareMore, index: '01', title: t('接收本轮陈述', 'Receive the statement'), engine: 'POST /ask', text: t('前端提交当前问题与 session_id。新案件由后端创建会话编号，后续补充内容沿用同一会话。', 'The frontend submits the current question and session_id. The backend creates a session ID for a new case, and follow-ups reuse the same session.') },
  { icon: ShieldCheck, index: '02', title: t('识别问题类别', 'Classify the question'), engine: 'Qwen3-0.6B', text: t('后端把本轮输入识别为法律类、闲聊类或违规类；只有法律类问题进入后续研判流程。', 'The backend classifies the input as legal, chit-chat or prohibited. Only legal questions enter the assessment flow.') },
  { icon: GitBranch, index: '03', title: t('判断事实与资料策略', 'Assess facts and retrieval strategy'), engine: 'Multi-turn controller', text: t('结合历史消息判断事实是否充分、是否切换话题，以及本轮需要重新检索还是复用已有资料。', 'Using the message history, it decides whether the facts are sufficient, whether the topic changed, and whether to retrieve again or reuse existing material.') },
  { icon: Search, index: '04', title: t('改写并检索', 'Rewrite and retrieve'), engine: 'FAISS + BM25', text: t('需要新资料时，系统规范化改写问题、提取关键词，并通过语义检索与关键词检索召回候选文本。', 'When new material is needed, the system normalizes the question, extracts keywords, and recalls candidate texts via semantic and keyword retrieval.') },
  { icon: Database, index: '05', title: t('相关性重排', 'Relevance reranking'), engine: 'BGE Reranker', text: t('候选法律文本经过相关性重排后形成上下文，并随本轮结果返回前端作为参考依据。', 'Candidate legal texts are reranked by relevance to form the context, which is returned to the frontend as references.') },
  { icon: Sparkles, index: '06', title: t('追问或生成回答', 'Follow up or answer'), engine: 'Qwen3-8B + LoRA', text: t('事实不足时返回一至三个补充问题；事实基本充分时，模型结合用户陈述与检索上下文生成回答。', 'If the facts are insufficient it returns one to three follow-up questions; otherwise the model answers using the user statement and the retrieved context.') },
  { icon: History, index: '07', title: t('保存与恢复会话', 'Save and restore the session'), engine: 'GET /history', text: t('后端保存每轮用户消息、助手回复和参考资料；浏览器可使用 session_id 恢复原有对话。', 'The backend stores each user message, assistant reply and references; the browser can restore the conversation with the session_id.') },
])
</script>

<template>
  <div class="process-page">
    <header class="process-hero">
      <div>
        <span class="section-label">Actual backend workflow</span>
        <h1>{{ t('劳动争议处理路径', 'Labor Dispute Workflow') }}</h1>
        <p>{{ t('本页只展示当前 Python 服务已经实现并通过接口返回的处理步骤。', 'This page shows only the steps the current Python service actually implements and returns through its API.') }}</p>
      </div>
      <div class="runtime-card"><BrainCircuit :size="22" /><div><small>{{ t('服务入口', 'Service entry') }}</small><strong>rag_round.py · 6008</strong></div></div>
    </header>

    <section class="route-note">
      <strong>{{ t('流程分支', 'Branches') }}</strong>
      <span>{{ t('事实不足 → 定向追问', 'Insufficient facts → targeted follow-up') }}</span>
      <span>{{ t('事实充分 → 按需检索 → 生成回答', 'Sufficient facts → retrieve if needed → answer') }}</span>
      <span>{{ t('同一话题 → 可复用参考资料', 'Same topic → references can be reused') }}</span>
    </section>

    <section class="process-grid" :aria-label="t('后端处理步骤', 'Backend processing steps')">
      <article v-for="stage in stages" :key="stage.index" class="process-card">
        <div class="process-index">{{ stage.index }}</div>
        <component :is="stage.icon" :size="22" aria-hidden="true" />
        <div class="process-copy">
          <small>{{ stage.engine }}</small>
          <h2>{{ stage.title }}</h2>
          <p>{{ stage.text }}</p>
        </div>
      </article>
    </section>

  </div>
</template>

<style scoped>
.process-page { max-width: 1240px; margin: 0 auto; padding: 2.2rem 2rem 4rem; }

.process-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 2rem; }
.process-hero h1 { margin: .6rem 0 0; font-size: 2.25rem; font-weight: 800; line-height: 1.2; letter-spacing: -.01em; color: var(--ink); background: linear-gradient(90deg, #0f1b33 0%, #2c4fb3 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.process-hero p { margin: .75rem 0 0; color: var(--muted); font-size: .95rem; line-height: 1.7; }
.runtime-card { min-width: 240px; display: flex; align-items: center; gap: .8rem; padding: .8rem 1.1rem; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow-sm); }
.runtime-card > svg { width: 40px; height: 40px; flex: 0 0 auto; padding: 9px; color: var(--primary); background: var(--primary-soft); border-radius: 11px; }
.runtime-card small, .runtime-card strong { display: block; }
.runtime-card small { color: var(--faint); font-size: .7rem; font-weight: 600; letter-spacing: .08em; }
.runtime-card strong { margin-top: .2rem; color: var(--ink); font: 700 .84rem ui-monospace, "Cascadia Mono", Consolas, monospace; }

.route-note { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; margin: 1.5rem 0 1.25rem; padding: .8rem 1.1rem; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow-sm); }
.route-note strong { margin-right: .3rem; color: var(--accent); font-size: .8rem; font-weight: 700; letter-spacing: .06em; }
.route-note span { padding: .3rem .8rem; color: var(--text); background: var(--bg-soft); border: 1px solid var(--line); border-radius: 999px; font-size: .78rem; }

.process-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
.process-card { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 1rem; align-items: start; padding: 1.4rem; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow-sm); overflow: hidden; transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease; }
.process-card:hover { transform: translateY(-2px); border-color: var(--primary-line); box-shadow: var(--shadow-md); }
.process-card:last-child { grid-column: 1 / -1; }
.process-index { position: absolute; top: .55rem; right: 1.1rem; color: #e2e6ee; font: 800 2.6rem ui-monospace, Consolas, monospace; line-height: 1; pointer-events: none; user-select: none; }
.process-card > svg { width: 46px; height: 46px; padding: 12px; color: var(--primary); background: var(--primary-soft); border-radius: 13px; }
.process-copy { position: relative; min-width: 0; }
.process-copy small { display: inline-block; padding: .15rem .55rem; color: var(--muted); background: var(--bg-soft); border: 1px solid var(--line); border-radius: 6px; font: 600 .7rem ui-monospace, Consolas, monospace; }
.process-copy h2 { margin: .6rem 0 0; color: var(--ink); font-size: 1.08rem; font-weight: 700; }
.process-copy p { margin: .5rem 0 0; color: var(--muted); font-size: .86rem; line-height: 1.75; }

@media (max-width: 820px) {
  .process-page { padding: 1.5rem 1rem 2.5rem; }
  .process-hero { flex-direction: column; align-items: stretch; gap: 1rem; }
  .process-hero h1 { font-size: 1.8rem; }
  .process-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
