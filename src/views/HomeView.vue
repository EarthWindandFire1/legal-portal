<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Bot, CircleAlert, Copy, Database, FileSearch,
  LoaderCircle, MessageSquareText, Plus, SearchCheck, Send, UserRound,
} from '@lucide/vue'
import { askLegalQuestion, loadConversationHistory, RagApiError } from '../services/ragApi'
import type { ConversationTurn, RagAskResponse } from '../types'
import { useLocale } from '../composables/useLocale'

const { t } = useLocale()

const SESSION_KEY = 'labor-rights-desk:round-session'

const question = ref('')
const pendingQuestion = ref('')
const pending = ref(false)
const restoring = ref(false)
const errorMessage = ref('')
const sessionId = ref<string | null>(null)
const turns = ref<ConversationTurn[]>([])
const latestResult = ref<RagAskResponse | null>(null)
const currentContexts = ref<string[]>([])
const elapsedMs = ref<number | null>(null)
const conversationRef = ref<HTMLElement | null>(null)
let requestController: AbortController | null = null

const characterCount = computed(() => question.value.length)
const canSubmit = computed(() => question.value.trim().length > 0 && question.value.length <= 4000 && !pending.value)
const keywords = computed(() => latestResult.value?.keywords?.split(/[,，、\s]+/).filter(Boolean) ?? [])
const retrievalStrategy = computed(() => {
  if (!latestResult.value) return t('等待处理', 'Pending')
  if (latestResult.value.rag_used) return t('本轮重新检索', 'Retrieved this round')
  if (latestResult.value.memory_reused) return t('复用已有资料', 'Reused existing material')
  return t('本轮未使用资料', 'No material used')
})
const latestAnswerStatus = computed(() => {
  if (!latestResult.value) return t('等待录入案情', 'Awaiting case facts')
  if (latestResult.value.status === 'clarify') return t('需要补充事实', 'More facts needed')
  if (latestResult.value.status === 'answer') return t('已形成研判意见', 'Assessment ready')
  return latestResult.value.classification || t('处理完成', 'Completed')
})

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

async function scrollConversation(): Promise<void> {
  await nextTick()
  conversationRef.value?.scrollTo({ top: conversationRef.value.scrollHeight, behavior: 'smooth' })
}

async function submitQuestion(): Promise<void> {
  const submitted = question.value.trim()
  if (!submitted || !canSubmit.value) return

  pending.value = true
  errorMessage.value = ''
  elapsedMs.value = null
  pendingQuestion.value = submitted
  question.value = ''
  void scrollConversation()
  requestController?.abort()
  requestController = new AbortController()
  const startedAt = performance.now()

  try {
    const data = await askLegalQuestion({ question: submitted, session_id: sessionId.value }, requestController.signal)
    const assistant = data.LLM_answer || data.message || t('服务已完成处理，但没有返回可展示的文本。', 'The service finished but returned no displayable text.')
    turns.value.push({ id: makeId(), user: submitted, assistant, status: data.status, rag_used: data.rag_used })
    latestResult.value = data
    currentContexts.value = data.contexts ?? []
    elapsedMs.value = Math.round(performance.now() - startedAt)
    question.value = ''

    if (data.session_id) {
      sessionId.value = data.session_id
      try { window.sessionStorage.setItem(SESSION_KEY, data.session_id) } catch { /* 当前页面仍可继续 */ }
    }
    await scrollConversation()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    question.value = submitted
    errorMessage.value = error instanceof Error ? error.message : t('请求失败，请检查本地模型服务。', 'Request failed. Please check the model service.')
  } finally {
    pending.value = false
    pendingQuestion.value = ''
  }
}

async function restoreHistory(): Promise<void> {
  let saved: string | null = null
  try { saved = window.sessionStorage.getItem(SESSION_KEY) } catch { return }
  if (!saved) return

  restoring.value = true
  requestController = new AbortController()
  try {
    const history = await loadConversationHistory(saved, requestController.signal)
    sessionId.value = history.session_id
    turns.value = history.turns.map((turn) => ({ ...turn, id: makeId() }))
    currentContexts.value = history.contexts ?? []
    await scrollConversation()
  } catch (error) {
    if (error instanceof RagApiError && error.status === 404) {
      try { window.sessionStorage.removeItem(SESSION_KEY) } catch { /* 忽略存储限制 */ }
    }
  } finally {
    restoring.value = false
  }
}

function startNewCase(): void {
  requestController?.abort()
  sessionId.value = null
  turns.value = []
  latestResult.value = null
  currentContexts.value = []
  errorMessage.value = ''
  elapsedMs.value = null
  try { window.sessionStorage.removeItem(SESSION_KEY) } catch { /* 不影响新案件 */ }
  document.querySelector<HTMLTextAreaElement>('#labor-question')?.focus()
}

async function copyAnswer(text: string): Promise<void> {
  try { await navigator.clipboard.writeText(text) } catch { errorMessage.value = t('无法自动复制，请手动选择文字。', 'Could not copy automatically. Please select the text manually.') }
}

onMounted(restoreHistory)
onBeforeUnmount(() => requestController?.abort())
</script>

<template>
  <div class="labor-workspace">
    <header class="case-hero">
      <div>
        <span class="section-label">Case assessment</span>
        <h1>{{ t('劳动争议案件研判', 'Labor Dispute Case Assessment') }}</h1>
        <p>{{ t('围绕劳动关系、关键时间、单位行为、证据材料与处理诉求，逐轮补齐案件事实。', 'Build up the case facts round by round: employment relationship, key dates, employer conduct, evidence and claims.') }}</p>
      </div>
      <div class="matter-number">
        <span>{{ t('会话编号', 'Session ID') }}</span>
        <strong>{{ sessionId ? sessionId.slice(0, 12).toUpperCase() : t('等待创建', 'Not created') }}</strong>
      </div>
    </header>

    <section class="case-overview" :aria-label="t('案件概览', 'Case overview')">
      <div><span>{{ t('会话轮次', 'Rounds') }}</span><strong>{{ turns.length }} {{ t('轮', 'rounds') }}</strong></div>
      <div><span>{{ t('参考材料', 'References') }}</span><strong>{{ currentContexts.length }} {{ t('条', 'items') }}</strong></div>
      <div><span>{{ t('资料策略', 'Retrieval strategy') }}</span><strong>{{ retrievalStrategy }}</strong></div>
      <div><span>{{ t('本轮状态', 'Status') }}</span><strong>{{ latestAnswerStatus }}</strong></div>
    </section>

    <div class="labor-layout">
      <aside class="intake-column" :aria-label="t('案情陈述提示', 'Statement guide')">
        <section class="desk-card factor-card">
          <header><span>01</span><div><small>INTAKE GUIDE</small><h2>{{ t('陈述建议', 'What to include') }}</h2></div></header>
          <ul class="intake-guide">
            <li><strong>{{ t('劳动关系', 'Employment relationship') }}</strong><small>{{ t('单位、岗位、入职及合同情况', 'Employer, position, start date and contract') }}</small></li>
            <li><strong>{{ t('关键时间', 'Key dates') }}</strong><small>{{ t('入职、欠薪、解除或受伤时间', 'Start, unpaid wages, termination or injury dates') }}</small></li>
            <li><strong>{{ t('争议事实', 'Disputed facts') }}</strong><small>{{ t('单位采取了什么具体行为', 'What exactly the employer did') }}</small></li>
            <li><strong>{{ t('现有材料', 'Available evidence') }}</strong><small>{{ t('合同、流水、考勤及沟通记录', 'Contract, bank records, attendance and messages') }}</small></li>
            <li><strong>{{ t('处理诉求', 'Claims') }}</strong><small>{{ t('希望支付、补偿或确认的事项', 'Payment, compensation or confirmation sought') }}</small></li>
          </ul>
          <p>{{ t('后端会结合历史对话判断事实是否充分；信息不足时会返回针对性的补充问题。', 'The backend uses the conversation history to judge whether the facts are sufficient, and asks targeted follow-up questions when they are not.') }}</p>
        </section>

        <section class="desk-card evidence-card">
          <header><span>02</span><div><small>CHECKLIST</small><h2>{{ t('常见证据', 'Common evidence') }}</h2></div></header>
          <ul>
            <li>{{ t('劳动合同或录用通知', 'Employment contract or offer letter') }}</li>
            <li>{{ t('工资流水与工资条', 'Bank records and payslips') }}</li>
            <li>{{ t('考勤、排班和工作记录', 'Attendance, shift and work records') }}</li>
            <li>{{ t('解除通知及沟通记录', 'Termination notice and messages') }}</li>
          </ul>
        </section>
      </aside>

      <section class="work-column" aria-labelledby="workbench-title">
        <section class="case-composer desk-card">
          <header class="workbench-header">
            <div><MessageSquareText :size="19" /><h2 id="workbench-title">{{ t('案情陈述与研判记录', 'Case Statement & Assessment') }}</h2></div>
            <button type="button" :disabled="pending" @click="startNewCase"><Plus :size="15" />{{ t('新建会话', 'New session') }}</button>
          </header>

          <section ref="conversationRef" class="record-stream" aria-live="polite">
            <div v-if="restoring" class="record-placeholder"><LoaderCircle class="spin" :size="22" />{{ t('正在恢复案件记录…', 'Restoring case record…') }}</div>
            <div v-else-if="!turns.length && !pending" class="record-placeholder">
              <strong>{{ t('尚无研判记录', 'No assessment yet') }}</strong><span>{{ t('提交第一段案情后，系统会判断是否需要继续补充事实。', 'After your first statement, the system will decide whether more facts are needed.') }}</span>
            </div>

            <article v-for="(turn, index) in turns" :key="turn.id" class="round-record">
              <div class="round-number"><small>ROUND</small><strong>{{ String(index + 1).padStart(2, '0') }}</strong></div>
              <div class="round-content">
                <section class="fact-statement">
                  <header><UserRound :size="16" /><span>{{ t('当事人陈述', 'Your statement') }}</span></header>
                  <p>{{ turn.user }}</p>
                </section>
                <section class="assessment-note">
                  <header>
                    <Bot :size="16" /><span>{{ t('研判意见', 'Assessment') }}</span>
                    <em>{{ turn.status === 'clarify' ? t('需补充事实', 'More facts needed') : turn.rag_used ? t('结合参考资料', 'With references') : t('基于会话事实', 'From conversation') }}</em>
                  </header>
                  <div>{{ turn.assistant }}</div>
                  <button type="button" :aria-label="t('复制本轮研判意见', 'Copy this assessment')" @click="copyAnswer(turn.assistant)"><Copy :size="14" />{{ t('复制意见', 'Copy') }}</button>
                </section>
              </div>
            </article>

            <div v-if="pending" class="round-record processing-record">
              <div class="round-number"><small>ROUND</small><strong>…</strong></div>
              <div class="round-content"><section class="fact-statement"><header><UserRound :size="16" /><span>{{ t('当事人陈述', 'Your statement') }}</span></header><p>{{ pendingQuestion }}</p></section><section class="assessment-note"><header><LoaderCircle class="spin" :size="16" /><span>{{ t('正在处理', 'Processing') }}</span></header><div class="processing-line"><i></i><span>{{ t('识别争议类型', 'Classifying dispute') }}</span><span>{{ t('检查案件要素', 'Checking case elements') }}</span><span>{{ t('匹配参考资料', 'Matching references') }}</span></div></section></div>
            </div>
          </section>

          <form @submit.prevent="submitQuestion">
            <div v-if="errorMessage" class="request-error" role="alert"><CircleAlert :size="17" /><span>{{ errorMessage }}</span></div>
            <label for="labor-question">{{ t('陈述案件事实或补充上一轮信息', 'Describe the case facts or add to the previous round') }}</label>
            <textarea
              id="labor-question"
              v-model="question"
              maxlength="4000"
              rows="3"
              :placeholder="t('建议说明：入职时间、岗位与工资、单位具体行为、发生时间、现有证据及希望解决的问题…', 'Suggested: start date, position and pay, what the employer did and when, evidence you have, and what you want resolved…')"
              :disabled="pending"
              @keydown.ctrl.enter.prevent="submitQuestion"
              @keydown.meta.enter.prevent="submitQuestion"
            ></textarea>
            <div class="composer-toolbar">
              <div><span>{{ characterCount }} / 4000</span></div>
              <button type="submit" :disabled="!canSubmit">
                <LoaderCircle v-if="pending" class="spin" :size="17" />
                <Send v-else :size="17" />
                {{ pending ? t('正在研判', 'Assessing') : t('提交研判', 'Submit') }}
              </button>
            </div>
          </form>
        </section>
      </section>

      <aside class="reference-column" :aria-label="t('本轮研判信息', 'Assessment details')">
        <section class="desk-card status-ledger">
          <header><span>{{ t('本轮处理单', 'This round') }}</span><strong>{{ latestAnswerStatus }}</strong></header>
          <dl>
            <div><dt>{{ t('问题分类', 'Category') }}</dt><dd>{{ latestResult?.classification || '—' }}</dd></div>
            <div><dt>{{ t('资料策略', 'Retrieval strategy') }}</dt><dd>{{ latestResult?.rag_used ? t('重新检索', 'Retrieved') : latestResult?.memory_reused ? t('复用资料', 'Reused') : t('尚未检索', 'Not retrieved') }}</dd></div>
            <div><dt>{{ t('命中材料', 'Matched material') }}</dt><dd>{{ currentContexts.length }} {{ t('条', 'items') }}</dd></div>
            <div><dt>{{ t('处理用时', 'Time taken') }}</dt><dd>{{ elapsedMs === null ? '—' : `${(elapsedMs / 1000).toFixed(1)} ${t('秒', 's')}` }}</dd></div>
          </dl>
        </section>

        <section class="desk-card rewrite-card">
          <header><SearchCheck :size="17" /><h2>{{ t('争议焦点归纳', 'Key Issues') }}</h2></header>
          <p v-if="latestResult?.rewritten">{{ latestResult.rewritten }}</p>
          <p v-else class="muted-copy">{{ t('系统将在完成首轮处理后归纳用于检索的争议焦点。', 'After the first round, the system will summarize the key issues used for retrieval.') }}</p>
          <div v-if="keywords.length" class="keyword-list"><span v-for="item in keywords" :key="item">{{ item }}</span></div>
        </section>

        <section class="desk-card source-drawer">
          <header><Database :size="17" /><h2>{{ t('参考依据', 'Legal References') }}</h2><span>{{ currentContexts.length }}</span></header>
          <div v-if="currentContexts.length" class="source-list">
            <details v-for="(context, index) in currentContexts" :key="`${index}-${context.slice(0, 24)}`" :open="index === 0">
              <summary><span>{{ t('依据', 'Source') }} {{ String(index + 1).padStart(2, '0') }}</span><FileSearch :size="15" /></summary>
              <p>{{ context }}</p>
            </details>
          </div>
          <p v-else class="muted-copy">{{ t('经混合检索与相关性重排后的法律文本将在此列示。', 'Legal texts found by hybrid retrieval and relevance reranking will be listed here.') }}</p>
        </section>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.labor-workspace { max-width: 1560px; margin: 0 auto; padding: 2.2rem 2rem 3.5rem; }

.case-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 2rem; margin-bottom: 1.5rem; }
.case-hero h1 { margin: .6rem 0 0; font-size: 2.25rem; font-weight: 800; line-height: 1.2; letter-spacing: -.01em; color: var(--ink); background: linear-gradient(90deg, #0f1b33 0%, #2c4fb3 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.case-hero p { margin: .75rem 0 0; color: var(--muted); font-size: .95rem; line-height: 1.7; }
.matter-number { min-width: 210px; padding: .8rem 1.1rem; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow-sm); }
.matter-number span, .matter-number strong { display: block; }
.matter-number span { color: var(--faint); font-size: .7rem; font-weight: 600; letter-spacing: .08em; }
.matter-number strong { margin-top: .3rem; color: var(--ink); font: 700 .88rem ui-monospace, "Cascadia Mono", Consolas, monospace; letter-spacing: .04em; }

.case-overview { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
.case-overview div { position: relative; padding: 1rem 1.15rem 1rem 1.45rem; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; box-shadow: var(--shadow-sm); overflow: hidden; }
.case-overview div::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--primary); }
.case-overview div:nth-child(2)::before { background: var(--teal); }
.case-overview div:nth-child(3)::before { background: #b9862e; }
.case-overview div:nth-child(4)::before { background: var(--violet); }
.case-overview span, .case-overview strong { display: block; }
.case-overview span { color: var(--muted); font-size: .76rem; }
.case-overview strong { margin-top: .35rem; color: var(--ink); font-size: 1.15rem; font-weight: 700; line-height: 1.3; }

.labor-layout { display: grid; grid-template-columns: 270px minmax(0, 1fr) 340px; gap: 1.25rem; align-items: start; }
.intake-column, .reference-column { display: grid; gap: 1.25rem; min-width: 0; }
.reference-column { align-self: stretch; grid-template-rows: auto auto 1fr; }
.desk-card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow-sm); overflow: hidden; }

.factor-card > header, .evidence-card > header { display: flex; align-items: center; gap: .8rem; padding: 1.1rem 1.15rem .85rem; }
.factor-card > header > span, .evidence-card > header > span { width: 34px; height: 34px; flex: 0 0 auto; display: grid; place-items: center; color: var(--primary); background: var(--primary-soft); border-radius: 10px; font: 800 .78rem ui-monospace, Consolas, monospace; }
.evidence-card > header > span { color: var(--teal); background: var(--teal-soft); }
.factor-card header small, .evidence-card header small { display: block; color: var(--faint); font-size: .62rem; font-weight: 600; letter-spacing: .14em; }
.factor-card h2, .evidence-card h2 { margin: .1rem 0 0; color: var(--ink); font-size: 1rem; font-weight: 700; }
.factor-card ul, .evidence-card ul { list-style: none; margin: 0; }
.intake-guide { padding: .1rem 1.15rem .3rem; }
.intake-guide li { display: block; position: relative; padding: .6rem 0 .6rem 1.4rem; }
.intake-guide li::before { content: ""; position: absolute; z-index: 1; left: 0; top: .98rem; width: 9px; height: 9px; background: var(--surface); border: 2px solid var(--primary); border-radius: 50%; }
.intake-guide li::after { content: ""; position: absolute; left: 4px; top: 1.6rem; bottom: -.95rem; width: 1px; background: var(--line-strong); }
.intake-guide li:last-child::after { display: none; }
.factor-card li strong, .factor-card li small { display: block; }
.factor-card li strong { color: var(--ink); font-size: .86rem; font-weight: 600; }
.factor-card li small { margin-top: .15rem; color: var(--muted); font-size: .74rem; line-height: 1.5; }
.factor-card > p { margin: .5rem 1.15rem 1.15rem; padding: .7rem .8rem; color: var(--muted); background: var(--bg-soft); border-radius: 10px; font-size: .73rem; line-height: 1.65; }
.evidence-card ul { padding: 0 1.15rem 1rem; }
.evidence-card li { position: relative; padding: .5rem 0 .5rem 1.75rem; color: var(--text); font-size: .83rem; line-height: 1.5; }
.evidence-card li::before { content: ""; position: absolute; left: 0; top: .62rem; width: 17px; height: 17px; background: var(--teal-soft); border-radius: 50%; }
.evidence-card li::after { content: ""; position: absolute; left: 6px; top: calc(.62rem + 3.5px); width: 5px; height: 8px; border: solid var(--teal); border-width: 0 2px 2px 0; transform: rotate(45deg); }

.work-column { position: relative; align-self: stretch; min-width: 0; min-height: 560px; }
.case-composer { position: absolute; inset: 0; display: flex; flex-direction: column; }
.workbench-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .9rem 1.15rem; border-bottom: 1px solid var(--line); }
.workbench-header > div { display: flex; align-items: center; gap: .6rem; color: var(--primary); }
.workbench-header h2 { margin: 0; color: var(--ink); font-size: 1rem; font-weight: 700; }
.workbench-header button { display: flex; align-items: center; gap: .35rem; min-height: 36px; padding: .35rem .85rem; color: var(--primary); background: var(--primary-soft); border-radius: 999px; font-size: .8rem; font-weight: 600; white-space: nowrap; transition: background .15s ease; }
.workbench-header button:hover:not(:disabled) { background: #d2dcf3; }
.case-composer form { flex: 0 0 auto; padding: .9rem 1.15rem 1rem; border-top: 1px solid var(--line); }
.case-composer label { display: block; margin-bottom: .55rem; color: var(--text); font-size: .82rem; font-weight: 600; }
.case-composer textarea { display: block; width: 100%; min-height: 78px; max-height: 220px; padding: .75rem 1rem; resize: vertical; color: var(--ink); background: var(--bg-soft); border: 1px solid var(--line-strong); border-radius: 14px; font-size: .92rem; line-height: 1.7; transition: border-color .15s ease, box-shadow .15s ease, background .15s ease; }
.case-composer textarea::placeholder { color: var(--faint); }
.case-composer textarea:focus { outline: none; background: var(--raised); border-color: var(--primary); box-shadow: 0 0 0 4px rgba(44, 79, 179, .14); }
.composer-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-top: .65rem; }
.composer-toolbar > div span { display: block; color: var(--faint); font-size: .76rem; font-variant-numeric: tabular-nums; }
.composer-toolbar > button { display: flex; align-items: center; gap: .45rem; padding: .68rem 1.3rem; color: #fff; background: var(--grad); border-radius: 12px; font-size: .9rem; font-weight: 700; box-shadow: 0 6px 16px rgba(44, 79, 179, .28); transition: transform .15s ease, box-shadow .15s ease; }
.composer-toolbar > button:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 10px 22px rgba(44, 79, 179, .34); }
.composer-toolbar > button:disabled { box-shadow: none; }
.request-error { display: flex; align-items: flex-start; gap: .5rem; margin-bottom: .85rem; padding: .7rem .85rem; color: #9b2c2c; background: #f5e4e2; border: 1px solid #e6c1bd; border-radius: 10px; font-size: .8rem; line-height: 1.55; }
.request-error svg { flex: 0 0 auto; margin-top: .1rem; }


.record-stream { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 1.1rem; padding: 1.15rem; overflow-y: auto; background: var(--bg-soft); scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent; }
.record-placeholder { flex: 1 1 auto; min-height: 110px; display: grid; place-content: center; justify-items: center; gap: .4rem; padding: 1rem; color: var(--faint); text-align: center; }
.record-placeholder strong { color: var(--text); font-size: .95rem; }
.record-placeholder span { font-size: .82rem; }
.round-record { display: flex; flex-direction: column; gap: .75rem; }
.round-number { align-self: center; display: flex; align-items: baseline; gap: .35rem; padding: .18rem .7rem; color: var(--faint); background: var(--surface); border: 1px solid var(--line); border-radius: 999px; }
.round-number small, .round-number strong { display: inline; }
.round-number small { font: 600 .58rem ui-monospace, Consolas, monospace; letter-spacing: .1em; }
.round-number strong { font: 700 .7rem ui-monospace, Consolas, monospace; }
.round-content { display: flex; flex-direction: column; gap: .75rem; min-width: 0; }
.fact-statement, .assessment-note { min-width: 0; }
.fact-statement { align-self: flex-end; max-width: 78%; color: #fff; background: var(--grad); border-radius: 18px 18px 4px 18px; box-shadow: 0 6px 16px rgba(42, 70, 150, .2); }
.assessment-note { align-self: flex-start; max-width: 88%; background: var(--raised); border: 1px solid var(--line); border-radius: 18px 18px 18px 4px; box-shadow: var(--shadow-sm); }
.fact-statement header, .assessment-note header { display: flex; align-items: center; gap: .45rem; padding: .75rem .95rem 0; color: var(--muted); font-size: .76rem; font-weight: 700; }
.fact-statement header { justify-content: flex-end; color: rgba(255, 255, 255, .78); }
.round-content .fact-statement p { color: #fff; }
.assessment-note header em { margin-left: auto; padding: .15rem .6rem; color: var(--accent); background: var(--accent-soft); border-radius: 999px; font-size: .7rem; font-style: normal; font-weight: 600; }
.fact-statement p, .assessment-note > div { margin: 0; padding: .5rem .95rem .85rem; color: #263247; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .9rem; line-height: 1.8; }
.assessment-note > button { display: flex; align-items: center; gap: .35rem; min-height: 32px; margin: 0 .7rem .7rem auto; padding: .25rem .6rem; color: var(--muted); border-radius: 8px; font-size: .74rem; transition: background .15s ease, color .15s ease; }
.assessment-note > button:hover { color: var(--primary); background: var(--primary-soft); }
.processing-line { display: flex !important; flex-wrap: wrap; align-items: center; gap: .55rem !important; color: var(--muted); }
.processing-line i { width: 8px; height: 8px; background: var(--primary); border-radius: 50%; animation: pulse 1s ease infinite; }
.processing-line span { padding: .2rem .6rem; background: var(--bg-soft); border: 1px solid var(--line); border-radius: 999px; font-size: .72rem; }

.status-ledger > header { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .95rem 1.1rem; color: #fff; background: var(--grad); }
.status-ledger > header span { font-size: .76rem; letter-spacing: .06em; opacity: .85; }
.status-ledger > header strong { padding: .2rem .65rem; background: rgba(255, 255, 255, .16); border-radius: 999px; font-size: .76rem; font-weight: 600; }
.status-ledger dl { margin: 0; padding: .3rem 1.1rem; }
.status-ledger dl div { display: flex; justify-content: space-between; gap: .7rem; padding: .7rem 0; border-bottom: 1px solid var(--line); }
.status-ledger dl div:last-child { border-bottom: 0; }
.status-ledger dt { color: var(--muted); font-size: .78rem; }
.status-ledger dd { margin: 0; color: var(--ink); text-align: right; font-size: .8rem; font-weight: 700; }

.rewrite-card, .source-drawer { padding: 1.05rem 1.1rem; }
.rewrite-card > header, .source-drawer > header { display: flex; align-items: center; gap: .5rem; color: var(--primary); }
.rewrite-card h2, .source-drawer h2 { margin: 0; color: var(--ink); font-size: .92rem; font-weight: 700; }
.source-drawer > header > span { margin-left: auto; min-width: 24px; padding: .1rem .45rem; color: var(--primary); background: var(--primary-soft); border-radius: 999px; text-align: center; font-size: .7rem; font-weight: 700; }
.rewrite-card > p, .muted-copy { margin: .7rem 0 0; color: var(--text); font-size: .8rem; line-height: 1.7; }
.muted-copy { color: var(--faint) !important; }
.keyword-list { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: .7rem; }
.keyword-list span { padding: .22rem .6rem; color: var(--primary); background: var(--primary-soft); border-radius: 999px; font-size: .72rem; font-weight: 500; }
.source-list { display: grid; gap: .5rem; margin-top: .75rem; }
.source-list details { background: var(--bg-soft); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.source-list summary { display: flex; align-items: center; justify-content: space-between; padding: .6rem .75rem; color: var(--text); cursor: pointer; list-style: none; font-size: .78rem; font-weight: 600; }
.source-list summary::-webkit-details-marker { display: none; }
.source-list details[open] summary { color: var(--primary); }
.source-list details p { max-height: 200px; overflow: auto; margin: 0; padding: .7rem .75rem; color: #414b60; background: var(--raised); border-top: 1px solid var(--line); white-space: pre-wrap; font-size: .76rem; line-height: 1.7; scrollbar-width: thin; }

.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { 50% { opacity: .35; } }

@media (max-width: 1240px) {
  .labor-layout { grid-template-columns: 250px minmax(0, 1fr); }
  .reference-column { grid-column: 1 / -1; position: static; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; }
}
@media (max-width: 900px) {
  .labor-workspace { padding: 1.5rem 1rem 2.5rem; }
  .case-hero { flex-direction: column; align-items: stretch; gap: 1rem; }
  .case-hero h1 { font-size: 1.8rem; }
  .case-overview { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
  .labor-layout { grid-template-columns: minmax(0, 1fr); }
  .work-column { order: -1; }
  .reference-column { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 560px) {
  .fact-statement, .assessment-note { max-width: 100%; }
}
</style>
