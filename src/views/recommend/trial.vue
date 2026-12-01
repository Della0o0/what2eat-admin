<template>
  <div class="app-container trial-page">
    <el-alert title="配餐试算只验证规则，不创建真实用户餐桌、采购清单或食记。草稿试算结果不代表已开放给用户。" type="info" :closable="false" show-icon/>
    <el-alert v-if="loadError" :title="loadError" type="error" :closable="false"><el-button link @click="loadOptions">重新加载目录</el-button></el-alert>
    <el-form v-if="options !== null" :model="form" label-width="120px" class="trial-form" :disabled="running">
      <el-form-item label="试算模式"><el-radio-group v-model="form.mode"><el-radio-button value="enabled">已启用规则</el-radio-button><el-radio-button value="draft">草稿验证</el-radio-button></el-radio-group></el-form-item>
      <div class="field-grid"><el-form-item label="人数场景模板" required><el-select v-model="form.templateId" filterable placeholder="请选择已维护的模板"><el-option v-for="t in templates" :key="t.id" :label="`${t.name} · ${t.body.people}人 · v${t.version}（${t.status}）`" :value="t.id"/></el-select></el-form-item><el-form-item label="口味投入约束" required><el-select v-model="form.policyId" filterable placeholder="请选择约束"><el-option v-for="p in policies" :key="p.id" :label="`${p.name} · v${p.version}（${p.status}）`" :value="p.id"/></el-select></el-form-item></div>
      <el-form-item label="结构化忌口"><el-select v-model="form.dietaryIds" multiple filterable :multiple-limit="50"><el-option v-for="d in options.dietary.filter(d => d.status === 'enabled')" :key="d.id" :label="d.name" :value="d.id"/></el-select></el-form-item>
      <el-form-item label="额外排除食材"><el-select v-model="form.ingredientIds" multiple filterable :multiple-limit="200"><el-option v-for="i in options.ingredients" :key="i.id" :label="i.name" :value="i.id"/></el-select></el-form-item>
      <el-form-item label="模拟屏蔽菜品"><el-select v-model="form.excludedDishIds" multiple filterable :multiple-limit="200"><el-option v-for="d in options.dishes" :key="d.id" :label="d.name" :value="d.id"/></el-select></el-form-item>
      <el-form-item label="复现种子"><el-input-number v-model="form.seed" :min="0" :max="1000000000" :precision="0"/><span class="hint">可留空；同条件同种子可复现</span></el-form-item>
      <el-form-item><el-button v-hasPermi="['recommend:trial:run']" type="primary" :loading="running" @click="run">运行配餐试算</el-button><el-button @click="reset">重置条件</el-button><el-button @click="loadOptions">刷新配置目录</el-button></el-form-item>
    </el-form>
    <el-alert v-if="error" :title="error" type="error" :closable="false"/>
    <template v-if="result !== null">
      <el-alert :title="result.success ? '完整组合验证通过' : result.reason === 'SEARCH_LIMIT' ? '达到计算上限，尚不能判断是否无解' : '无法满足完整配餐条件'" :type="result.success ? 'success' : 'warning'" :closable="false"><p v-for="text in result.messages" :key="text">{{ text }}</p></el-alert>
      <p>模板：{{ result.template.name }} v{{ result.template.version }} ｜ 约束：{{ result.policy.name }} v{{ result.policy.version }} ｜ 模式：{{ result.mode }} ｜ 种子：{{ result.seed }} ｜ 搜索节点：{{ result.visited }}</p>
      <h3>角色候选诊断</h3>
      <el-table :data="result.candidates" border><el-table-column prop="roleName" label="角色" min-width="100"/><el-table-column prop="required" label="需要" width="80"/><el-table-column prop="before" label="上架候选" width="100"/><el-table-column prop="eligible" label="过滤后" width="90"/><el-table-column label="排除原因（首个原因）" min-width="240"><template #default="{ row }"><span v-for="(count,reason) in row.excluded" :key="reason" class="hint">{{ reason }}：{{ count }}</span></template></el-table-column></el-table>
      <template v-if="result.success"><h3>试算菜品（{{ result.items.length }}道）</h3>
        <el-card v-for="(pick, pickIndex) in result.items" :key="pick.revision.dishId" class="pick-card"><template #header><strong>{{ pick.roleName }} · {{ pick.revision.profile.name }}</strong><el-tag v-if="pick.hard" type="warning">硬菜</el-tag><span class="hint">发布v{{ pick.revision.revisionNo }} · 目标{{ pick.targetServings }}份 · 系数{{ pick.portionFactor }}</span><div class="swap-actions"><el-checkbox v-model="locks[pick.revision.dishId]" :disabled="running">锁定</el-checkbox><el-button :disabled="running || locks[pick.revision.dishId]" @click="swap(pickIndex)">换一道试算</el-button></div></template>
          <el-collapse><el-collapse-item title="查看原始菜谱与本次用料" :name="pick.revision.dishId"><h4>本次目标份数用料</h4><el-table :data="pick.requirements" border><el-table-column prop="ingredientName" label="食材" min-width="100"/><el-table-column label="本次用量" min-width="130"><template #default="{ row }">{{ row.quantityMode === 'text' ? row.amountText : `${row.amount} ${row.unitName}` }}</template></el-table-column><el-table-column label="缩放" width="100"><template #default="{ row }">{{ row.quantityMode === 'text' ? '文本保持' : row.scalable ? '随份数' : '固定量' }}</template></el-table-column></el-table>
          <DishPreview :profile="pick.revision.profile" :content="pick.revision.content" :options="previewOptions" snapshot/>
          </el-collapse-item></el-collapse>
        </el-card>
      </template>
    </template>
  </div>
</template>
<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { ruleOptions, trialRule } from '@/api/recommend'
import type { TrialForm, TrialResult, RuleOptions } from '@/api/recommend'
import DishPreview from '@/views/dish/components/DishPreview.vue'
defineOptions({ name: 'RecommendationTrial' })
const locks = reactive<Record<string, boolean>>({})
const options = ref<RuleOptions | null>(null); const loadError = ref(''); const error = ref(''); const running = ref(false); const result = ref<TrialResult | null>(null)
const initial = (): TrialForm => ({ templateId: '', policyId: '', mode: 'enabled', dietaryIds: [], ingredientIds: [], excludedDishIds: [], seed: null, current: [], replaceIndex: null })
const form = reactive<TrialForm>(initial()); const previewOptions = { tags: [], ingredients: [], units: [] }; let sequence = 0; let optionSequence = 0
const templates = computed(() => options.value === null ? [] : options.value.template.filter(t => form.mode === 'enabled' ? t.status === 'enabled' : t.status !== 'disabled'))
const policies = computed(() => options.value === null ? [] : options.value.policy.filter(p => form.mode === 'enabled' ? p.status === 'enabled' : p.status !== 'disabled'))
async function loadOptions() {
  const current = ++optionSequence; loadError.value = ''; result.value = null
  try { const res = await ruleOptions(); if(current === optionSequence) { options.value = res.data; if(!templates.value.some(t=>t.id === form.templateId)) form.templateId = ''; if(!policies.value.some(p=>p.id === form.policyId)) form.policyId = '' } }
  catch(e) { if(current === optionSequence) { options.value = null; loadError.value = e instanceof Error ? e.message : '目录加载失败' } }
}
watch(() => form.mode, () => { form.templateId = ''; form.policyId = '' })
watch(form, () => { result.value = null; error.value = '' }, { deep: true, flush: 'sync' })
function reset() { Object.assign(form, initial()) }
async function run() {
  if(running.value) return
  result.value = null; error.value = ''
  if(form.templateId === '' || form.policyId === '') { error.value = '请选择模板和推荐约束'; return }
  const current = ++sequence; running.value = true
  try { const res = await trialRule(JSON.parse(JSON.stringify(form))); if(current === sequence) { result.value = res.data; for(const pick of res.data.items) locks[pick.revision.dishId] = false } }
  catch(e) { if(current === sequence) error.value = e instanceof Error ? e.message : '试算失败，请重试' }
  finally { if(current === sequence) running.value = false }
}
async function swap(index: number) {
  if(result.value === null || running.value) return
  const current = ++sequence; running.value = true; error.value = ''
  const selected = result.value.items.map(pick => ({ roleId: pick.roleId, dishId: pick.revision.dishId, revisionId: pick.revision.id, locked: locks[pick.revision.dishId] }))
  try {
    const res = await trialRule(JSON.parse(JSON.stringify({ ...form, current: selected, replaceIndex: index })))
    if(current !== sequence) return
    if(res.data.success) { result.value = res.data; for(const pick of res.data.items) if(!(pick.revision.dishId in locks)) locks[pick.revision.dishId] = false }
    else error.value = res.data.messages.join('；') + '，当前试算组合保持不变'
  } catch(e) { if(current === sequence) error.value = e instanceof Error ? e.message : '换菜试算失败，当前组合保持不变' }
  finally { if(current === sequence) running.value = false }
}
onMounted(loadOptions); onBeforeUnmount(() => { ++sequence; ++optionSequence })
</script>
<style scoped>.trial-form { margin:24px 0 }.field-grid { display:grid;grid-template-columns:1fr 1fr }.el-select { width:100% }.hint { color:var(--el-text-color-secondary);margin:0 8px }.pick-card { margin-top:16px }.swap-actions { display:flex;gap:12px;align-items:center;margin-top:8px } @media(max-width:650px) { .field-grid { grid-template-columns:1fr }.trial-form :deep(.el-form-item) { flex-direction:column;align-items:stretch }.trial-form :deep(.el-form-item__label) { width:100%!important;justify-content:flex-start }.trial-form :deep(.el-form-item__content) { margin-left:0!important;width:100% } }</style>
