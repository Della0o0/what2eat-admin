<template>
  <div class="app-container rules-page">
    <el-alert :title="kind === 'template' ? '只开放已明确并启用的人数场景组合；硬菜是热菜属性目标，不额外增加菜数。' : kind === 'policy' ? '口味和难度偏好只影响排序；忌口、屏蔽与同桌去重始终执行，不能关闭。' : kind === 'dietary' ? '通过标准食材精确维护忌口映射，不根据菜名或任意文字猜测。' : '搭配角色决定推荐和同类换菜边界；菜品展示分类与搭配角色分开维护。'" type="info" :closable="false" show-icon />
    <el-form :inline="true" class="search-form" @submit.prevent="search">
      <el-form-item label="名称或编码"><el-input v-model="query.name" clearable maxlength="80" @keyup.enter="search" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="query.status" clearable style="width:140px"><el-option label="启用" value="enabled"/><el-option label="停用" value="disabled"/><el-option v-if="kind === 'template' || kind === 'policy'" label="草稿" value="draft"/></el-select></el-form-item>
      <el-form-item><el-button type="primary" @click="search">搜索</el-button><el-button @click="reset">重置</el-button></el-form-item>
    </el-form>
    <div class="toolbar">
      <el-button v-hasPermi="[`recommend:${permissionKind}:add`]" type="primary" :disabled="options === null" @click="create">新增{{ title }}</el-button>
      <el-button v-if="kind === 'role'" v-hasPermi="['recommend:role:edit']" :disabled="options === null" @click="assignmentOpen = true">配置候选菜品</el-button>
      <el-button @click="reload">刷新目录与列表</el-button>
    </div>
    <el-alert v-if="loadError" :title="loadError" type="error" :closable="false"><el-button link @click="reload">重试</el-button></el-alert>
    <el-table v-loading="loading" :data="rows" row-key="id" border>
      <el-table-column prop="code" label="编码" min-width="150"/><el-table-column prop="name" label="名称" min-width="150"/>
      <el-table-column label="配置摘要" min-width="260"><template #default="{ row }">{{ summary(row as RuleConfig) }}</template></el-table-column>
      <el-table-column label="状态" width="90"><template #default="{ row }"><el-tag :type="row.status === 'enabled' ? 'success' : 'info'">{{ states[row.status as keyof typeof states] }}</el-tag></template></el-table-column>
      <el-table-column prop="version" label="版本" width="70"/>
      <el-table-column label="操作" width="110"><template #default="{ row }"><el-button v-hasPermi="[`recommend:${permissionKind}:edit`]" link type="primary" @click="edit(row as RuleConfig)">编辑 / 启停</el-button></template></el-table-column>
      <template #empty>{{ loadError ? '加载失败，请重试' : '暂无配置，请新增' }}</template>
    </el-table>
    <pagination v-show="total > 0" v-model:page="query.pageNum" v-model:limit="query.pageSize" :total="total" @pagination="load" />
    <el-dialog v-model="open" :title="`${editingId === undefined ? '新增' : '编辑'}${title}`" width="800px" :before-close="closeEditor" :close-on-click-modal="false" append-to-body>
      <el-alert v-if="saveError" :title="saveError" type="error" :closable="false" />
      <el-button v-if="conflicted" type="warning" @click="reloadEditor">放弃输入并读取最新版本</el-button>
      <el-form v-if="options !== null" :model="form" label-width="125px" :disabled="saving" class="edit-form">
        <el-form-item label="编码" required><el-input v-model="form.code" :disabled="editingId !== undefined" maxlength="64" placeholder="小写字母开头，仅含字母、数字、下划线"/></el-form-item>
        <el-form-item label="名称" required><el-input v-model="form.name" maxlength="80" show-word-limit /></el-form-item>
        <div class="field-grid"><el-form-item label="状态" required><el-select v-model="form.status"><el-option label="启用" value="enabled"/><el-option label="停用" value="disabled"/><el-option v-if="kind === 'template' || kind === 'policy'" label="草稿" value="draft"/></el-select></el-form-item><el-form-item label="排序"><el-input-number v-model="form.sortOrder" :min="0" :max="9999"/></el-form-item></div>
        <template v-if="kind === 'role'"><el-form-item label="角色类别" required><el-select v-model="form.body.category" :disabled="editingId !== undefined"><el-option label="热菜" value="hot"/><el-option label="凉菜" value="cold"/><el-option label="汤品" value="soup"/></el-select></el-form-item></template>
        <template v-if="kind === 'template'">
          <div class="field-grid"><el-form-item label="场景" required><el-select v-model="form.body.scene"><el-option label="家庭餐食" value="family"/><el-option label="聚会聚餐" value="party"/><el-option label="带饭便当" value="lunchbox"/></el-select></el-form-item><el-form-item label="人数" required><el-input-number v-model="form.body.people" :min="1" :max="100"/></el-form-item></div>
          <el-form-item label="角色数量" :required="form.status === 'enabled'"><div class="full-width">
            <div v-for="(line, index) in form.body.roles" :key="index" class="repeat-row"><el-select v-model="line.roleId" placeholder="选择角色"><el-option v-for="role in options.role" :key="role.id" :label="`${role.name}（${role.status === 'enabled' ? '启用' : '停用'}）`" :value="role.id" :disabled="role.status !== 'enabled'"/></el-select><el-input-number v-model="line.count" :min="1" :max="30"/><el-button type="danger" link @click="form.body.roles.splice(index, 1)">移除</el-button></div>
            <el-button :disabled="form.body.roles.length >= 20" @click="form.body.roles.push({ roleId: '', count: 1 })">添加角色</el-button><span class="hint">合计 {{ totalDishes }} 道（上限30）</span>
          </div></el-form-item>
          <el-form-item label="硬菜目标"><el-input-number v-model="form.body.hardTarget" :min="0" :max="30"/><span class="hint">计入热菜，不额外增加数量</span></el-form-item>
          <el-form-item v-if="form.body.hardTarget > 0" label="硬菜属性标签" required><el-select v-model="form.body.hardTagId" filterable><el-option v-for="tag in attributeTags" :key="tag.id" :value="tag.id" :label="tag.name" :disabled="tag.status !== 'enabled'"/></el-select></el-form-item>
          <el-form-item label="份量策略" :required="form.status === 'enabled'"><el-select v-model="form.body.portionMode" clearable @clear="form.body.portionMode = null"><el-option label="按用餐人数缩放" value="linear_to_people"/><el-option label="每道菜固定目标份数" value="fixed_servings"/></el-select></el-form-item>
          <el-form-item v-if="form.body.portionMode === 'fixed_servings'" label="固定份数" required><el-input-number v-model="form.body.fixedServings" :min="1" :max="100"/></el-form-item>
          <el-alert title="数字用量仅在菜谱标明可缩放时调整；“适量”等文本保持原文。未确定份量策略时请保存草稿。" type="info" :closable="false"/>
        </template>
        <template v-if="kind === 'policy'">
          <el-form-item label="口味偏好" required><el-select v-model="form.body.taste" filterable><el-option label="随机美味 / 无口味偏好" value="any"/><el-option v-for="tag in tasteTags" :key="tag.id" :value="tag.id" :label="tag.name" :disabled="tag.status !== 'enabled'"/></el-select></el-form-item>
          <el-form-item label="做饭投入" required><el-select v-model="form.body.effort"><el-option label="省点事" value="easy"/><el-option label="正常做" value="normal"/><el-option label="认真做" value="serious"/></el-select></el-form-item>
          <el-form-item label="难度软偏好"><el-input-number v-model="form.body.preferredMin" :min="1" :max="5" placeholder="下限"/><span class="hint">至</span><el-input-number v-model="form.body.preferredMax" :min="1" :max="5" placeholder="上限"/></el-form-item>
          <el-form-item label="难度硬上限"><el-input-number v-model="form.body.maxDifficulty" :min="1" :max="5"/><span class="hint">留空表示不限制</span></el-form-item>
          <el-form-item label="单菜耗时上限"><el-input-number v-model="form.body.maxMinutes" :min="1" :max="1440"/><span class="hint">分钟，留空表示不限制</span></el-form-item>
          <el-form-item label="额外口味权重"><div class="full-width"><div v-for="(line,index) in form.body.tasteWeights" :key="index" class="repeat-row"><el-select v-model="line.tagId" filterable placeholder="口味标签"><el-option v-for="tag in tasteTags" :key="tag.id" :value="tag.id" :label="tag.name" :disabled="tag.status !== 'enabled'"/></el-select><el-input-number v-model="line.weight" :min="0" :max="100"/><el-button type="danger" link @click="form.body.tasteWeights.splice(index, 1)">移除</el-button></div><el-button :disabled="form.body.tasteWeights.length >= 30" @click="form.body.tasteWeights.push({ tagId: '', weight: 0 })">添加权重</el-button></div></el-form-item>
          <el-alert title="软偏好不会排除其他菜；候选不足时不会自动放宽硬限制。难度偏好上下限应同时填写或同时清空。" type="info" :closable="false"/>
        </template>
        <el-form-item v-if="kind === 'dietary'" label="忌口标准食材" required><el-select v-model="form.body.ingredientIds" multiple filterable :multiple-limit="200" placeholder="选择需要排除的标准食材"><el-option v-for="ingredient in options.ingredients" :key="ingredient.id" :value="ingredient.id" :label="ingredient.name"/></el-select></el-form-item>
      </el-form>
      <template #footer><el-button :disabled="saving" @click="closeEditor()">取消</el-button><el-button type="primary" :loading="saving" :disabled="conflicted" @click="save">保存</el-button></template>
    </el-dialog>
    <CandidateEditor v-if="options !== null" v-model="assignmentOpen" :options="options" @saved="reload" />
  </div>
</template>
<script setup lang="ts">
import { computed, ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listRules, getRule, saveRule, ruleOptions, newRule } from '@/api/recommend'
import type { RuleKind, RuleConfig, RuleForm, RuleOptions } from '@/api/recommend'
import CandidateEditor from './CandidateEditor.vue'
const props = defineProps<{ kind: RuleKind }>()
const titles = { role: '搭配角色', template: '人数场景模板', policy: '推荐约束', dietary: '结构化忌口' }
const states = { enabled: '启用', disabled: '停用', draft: '草稿' }
const title = computed(() => titles[props.kind]); const permissionKind = computed(() => props.kind === 'dietary' ? 'policy' : props.kind)
const query = reactive({ pageNum: 1, pageSize: 10, name: '', status: '' })
const rows = ref<RuleConfig[]>([]); const total = ref(0); const options = ref<RuleOptions | null>(null)
const loading = ref(false); const loadError = ref(''); let sequence = 0; let optionSequence = 0; let editSequence = 0
const open = ref(false); const editingId = ref<string>(); const form = ref<RuleForm>(newRule(props.kind))
const saving = ref(false); const saveError = ref(''); const conflicted = ref(false); const baseline = ref(''); const assignmentOpen = ref(false)
const totalDishes = computed(() => form.value.body.roles.reduce((n,r) => n + r.count, 0))
const attributeTags = computed(() => options.value === null ? [] : options.value.tags.filter(t => t.tagType === 'attribute'))
const tasteTags = computed(() => options.value === null ? [] : options.value.tags.filter(t => t.tagType === 'taste'))
function message(error: unknown) { return error instanceof Error ? error.message : '操作失败，请重试' }
function summary(row: RuleConfig) {
  if (props.kind === 'role') return `类别：${row.body.category === 'hot' ? '热菜' : row.body.category === 'cold' ? '凉菜' : '汤品'}`
  if (props.kind === 'template') {
    if(options.value === null) return '角色目录正在加载，请稍候'
    const counts = { hot: 0, cold: 0, soup: 0 }
    for(const line of row.body.roles) {
      const role = options.value.role.find(r => r.id === line.roleId)
      if(role === undefined || role.body.category === null) return '角色目录缺失，请刷新检查'
      counts[role.body.category] += line.count
    }
    const scenes = { family: '家庭餐食', party: '聚会聚餐', lunchbox: '带饭便当' }
    return `${row.body.people}人 · ${row.body.scene === null ? '场景未配置' : scenes[row.body.scene]} · ${counts.cold}凉${counts.hot}热${counts.soup}汤 · 硬菜目标${row.body.hardTarget}`
  }
  if (props.kind === 'dietary') return `排除 ${row.body.ingredientIds.length} 种标准食材`
  return `口味 ${row.body.taste} · 投入 ${row.body.effort} · ${row.body.maxDifficulty === null ? '无难度硬上限' : `难度≤${row.body.maxDifficulty}`}`
}
async function load() {
  const current = ++sequence; loading.value = true; loadError.value = ''
  try { const res = await listRules(props.kind, { ...query }); if (current !== sequence) return; rows.value = res.rows; total.value = res.total }
  catch (e) { if (current !== sequence) return; rows.value = []; total.value = 0; loadError.value = message(e) }
  finally { if (current === sequence) loading.value = false }
}
async function loadOptions() {
  const current = ++optionSequence
  try { const res = await ruleOptions(); if (current === optionSequence) options.value = res.data }
  catch(e) { if(current === optionSequence) { options.value = null; loadError.value = message(e) } }
}
async function reload() { await Promise.all([load(), loadOptions()]) }
function search() { query.pageNum = 1; void load() }
function reset() { query.name = ''; query.status = ''; search() }
function setEditor(data: RuleForm, id: string | undefined) { form.value = JSON.parse(JSON.stringify(data)); editingId.value = id; saveError.value = ''; conflicted.value = false; baseline.value = JSON.stringify(form.value); open.value = true }
function create() { ++editSequence; setEditor(newRule(props.kind), undefined) }
async function edit(row: RuleConfig) {
  const current = ++editSequence
  try { const res = await getRule(props.kind, row.id); if (current === editSequence) setEditor(res.data, row.id) } catch(e) { ElMessage.error(message(e)) }
}
async function confirmDiscard() { try { await ElMessageBox.confirm('有未保存的输入，确认放弃？', '未保存内容', { type: 'warning' }); return true } catch { return false } }
async function closeEditor(done?: () => void) {
  if(saving.value) return
  if (JSON.stringify(form.value) !== baseline.value && !(await confirmDiscard())) return
  ++editSequence; open.value = false; if (done !== undefined) done()
}
async function reloadEditor() { if (editingId.value !== undefined && await confirmDiscard()) await edit({ id: editingId.value } as RuleConfig) }
async function save() {
  if(saving.value || conflicted.value) return
  if(!/^[a-z][a-z0-9_]{0,63}$/.test(form.value.code) || form.value.name.trim().length === 0) { saveError.value = '请填写有效编码和名称'; return }
  saving.value = true; saveError.value = ''
  try { await saveRule(props.kind, editingId.value, JSON.parse(JSON.stringify(form.value))); open.value = false; ElMessage.success('保存成功'); await reload() }
  catch(e) { saveError.value = message(e); conflicted.value = saveError.value.includes('记录已被修改') }
  finally { saving.value = false }
}
async function canLeave() {
  if(saving.value) return false
  if(open.value && JSON.stringify(form.value) !== baseline.value && !(await confirmDiscard())) return false
  open.value = false; return true
}
defineExpose({ canLeave })
onBeforeRouteLeave(canLeave)
onMounted(reload)
onBeforeUnmount(() => { ++sequence; ++optionSequence; ++editSequence })
</script>
<style scoped>
.search-form { margin-top:20px }.toolbar { display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px }.field-grid { display:grid;grid-template-columns:1fr 1fr }.repeat-row { display:flex;gap:8px;margin-bottom:8px;align-items:center }.repeat-row .el-select { min-width:120px;flex:1 }.full-width { width:100% }.hint { color:var(--el-text-color-secondary);margin:0 8px }.edit-form { margin-top:16px }.rules-page :deep(.el-select) { width:100% }.rules-page :deep(.el-table__empty-text) { width:100%;line-height:24px;padding:16px 8px }
@media(max-width:600px) { .field-grid { grid-template-columns:1fr }.repeat-row { flex-wrap:wrap }.edit-form :deep(.el-form-item) { flex-direction:column;align-items:stretch }.edit-form :deep(.el-form-item__label) { width:100%!important;justify-content:flex-start }.edit-form :deep(.el-form-item__content) { margin-left:0!important;width:100% } }
</style>
