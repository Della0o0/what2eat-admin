<template>
  <div class="app-container dish-page">
    <div class="heading">
      <div><h2>菜品档案</h2><p>维护展示资料和菜谱草稿；发布生成独立快照，上架后才可用于公开列表和推荐。</p></div>
      <el-button v-hasPermi="['dish:profile:add']" type="primary" :disabled="optionsError !== ''" @click="create">新增菜品</el-button>
    </div>
    <el-form inline class="search" @submit.prevent="search">
      <el-form-item label="名称 / 编码"><el-input v-model="query.name" placeholder="搜索菜品" clearable @keyup.enter="search" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="query.status" placeholder="全部状态"><el-option label="全部状态" value="" />
        <el-option label="草稿" value="draft" /><el-option label="已上架" value="listed" /><el-option label="已下架" value="unlisted" /></el-select></el-form-item>
      <el-form-item label="菜系"><el-select v-model="query.cuisine" placeholder="全部菜系"><el-option label="全部菜系" value="" />
        <el-option v-for="tag in tags('cuisine')" :key="tag.id" :value="tag.id" :label="tag.name" /></el-select></el-form-item>
      <el-form-item label="荤素"><el-select v-model="query.foodType" placeholder="全部分类"><el-option label="全部分类" value="" />
        <el-option v-for="tag in tags('food_type')" :key="tag.id" :value="tag.id" :label="tag.name" /></el-select></el-form-item>
      <el-button type="primary" @click="search">搜索</el-button><el-button @click="reset">重置</el-button>
    </el-form>
    <el-alert v-if="optionsError" type="error" :title="optionsError" :closable="false"><el-button @click="loadOptions">重试选项</el-button></el-alert>
    <el-alert v-if="loadError" type="error" :title="loadError" :closable="false"><el-button @click="load">重新加载</el-button></el-alert>
    <p v-if="appStore.device === 'mobile'" class="muted">左右滑动表格，查看菜品资料和操作。</p>
    <el-table v-loading="loading" :data="rows" row-key="id">
      <el-table-column label="封面" width="90"><template #default="{ row }">
        <el-image v-if="row.profile.coverKey" :src="baseApi + row.profile.coverKey" fit="cover" style="width:56px;height:48px"><template #error>缺图</template></el-image>
        <span v-else class="muted">未上传</span>
      </template></el-table-column>
      <el-table-column label="名称 / 编码" min-width="180"><template #default="{ row }"><b>{{ row.profile.name === '' ? '未命名草稿' : row.profile.name }}</b><div class="muted">{{ row.code }}</div></template></el-table-column>
      <el-table-column label="分类" min-width="140"><template #default="{ row }">{{ tagName(row.profile.cuisineTagId) }} / {{ tagName(row.profile.foodTypeTagId) }}</template></el-table-column>
      <el-table-column label="耗时" width="100"><template #default="{ row }">{{ row.profile.durationMinutes === null ? '未填写' : `${row.profile.durationMinutes} 分钟` }}</template></el-table-column>
      <el-table-column label="菜谱草稿" min-width="120"><template #default="{ row }">{{ row.content.ingredients.length }} 用料 / {{ row.content.steps.length }} 步骤</template></el-table-column>
      <el-table-column label="可见状态" width="100"><template #default="{ row }"><el-tag :type="row.status === 'listed' ? 'success' : 'info'">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
      <el-table-column label="公开版本" width="100"><template #default="{ row }">{{ row.currentRevisionId === null ? '未发布' : '已有版本' }}</template></el-table-column>
      <el-table-column label="操作" :fixed="appStore.device === 'mobile' ? false : 'right'" min-width="250"><template #default="{ row }">
        <el-button v-hasPermi="['dish:profile:query']" link type="primary" :disabled="busy" @click="preview(row.id)">详情</el-button>
        <el-button v-hasPermi="['dish:profile:edit']" link type="primary" :disabled="busy || optionsError !== ''" @click="edit(row.id)">编辑</el-button>
        <el-button v-hasPermi="['dish:profile:publish']" link type="primary" :disabled="busy" @click="act(row.id, 'publish')">发布</el-button>
        <el-button v-hasPermi="['dish:profile:status']" link :type="row.status === 'listed' ? 'warning' : 'success'" :disabled="busy" @click="act(row.id, 'status')">{{ row.status === 'listed' ? '下架' : '上架' }}</el-button>
      </template></el-table-column>
    </el-table>
    <pagination v-show="total > 0" :total="total" v-model:page="query.pageNum" v-model:limit="query.pageSize" @pagination="load" />

    <el-dialog v-model="editor" :title="editingId === undefined ? '新增菜品' : '编辑菜品草稿'" width="min(1060px, 96vw)"
      :close-on-click-modal="false" :before-close="closeEditor" destroy-on-close>
      <el-alert type="info" :closable="false" title="允许保存未完成草稿。修改草稿不影响已发布版本；保存后在列表中发布，再明确执行上架。" />
      <el-tabs v-model="tab">
        <el-tab-pane label="展示资料" name="profile">
          <el-form label-width="100px" class="profile-form">
            <el-form-item label="编码" required><el-input v-model="form.code" maxlength="64" :disabled="editingId !== undefined" placeholder="例如 tomato_egg" /></el-form-item>
            <el-form-item label="菜品名称"><el-input v-model="form.profile.name" maxlength="80" /></el-form-item>
            <el-form-item label="封面">
              <el-upload accept=".jpg,.jpeg,.png,.webp" :show-file-list="false" :http-request="upload" :before-upload="beforeUpload" :disabled="uploading || saving">
                <el-button :loading="uploading">上传封面</el-button>
              </el-upload>
              <el-image v-if="form.profile.coverKey" :src="baseApi + form.profile.coverKey" fit="cover" class="cover-thumb" />
              <el-button v-if="form.profile.coverKey" link :disabled="saving" @click="form.profile.coverKey = ''">移除引用</el-button>
              <span class="muted">JPG、PNG、WebP，最多5MB</span>
            </el-form-item>
            <el-form-item label="菜系"><el-select v-model="form.profile.cuisineTagId" clearable :value-on-clear="null">
              <el-option v-for="tag in tags('cuisine')" :key="tag.id" :value="tag.id" :label="tag.name" :disabled="tag.status !== 'enabled'" /></el-select></el-form-item>
            <el-form-item label="荤素分类"><el-select v-model="form.profile.foodTypeTagId" clearable :value-on-clear="null">
              <el-option v-for="tag in tags('food_type')" :key="tag.id" :value="tag.id" :label="tag.name" :disabled="tag.status !== 'enabled'" /></el-select></el-form-item>
            <el-form-item label="附加标签"><el-select v-model="form.profile.tagIds" multiple>
              <el-option v-for="tag in extraTags" :key="tag.id" :value="tag.id" :label="tag.name" :disabled="tag.status !== 'enabled'" /></el-select></el-form-item>
            <el-form-item label="难度（星）"><el-input-number v-model="form.profile.difficulty" :min="1" :max="5" :precision="0" /></el-form-item>
            <el-form-item label="耗时（分钟）"><el-input-number v-model="form.profile.durationMinutes" :min="1" :max="1440" :precision="0" /></el-form-item>
            <el-form-item label="热量（可选）"><el-input :model-value="form.profile.caloriesKcal" placeholder="kcal，十进制数" @update:model-value="caloriesChanged" /></el-form-item>
            <el-form-item v-if="form.profile.caloriesKcal !== null" label="热量口径"><el-select v-model="form.profile.calorieBasis">
              <el-option label="每份" value="per_serving" /><el-option label="每100克" value="per_100g" /></el-select></el-form-item>
            <el-form-item label="营养说明"><el-input v-model="form.profile.nutritionNote" type="textarea" maxlength="500" /></el-form-item>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="用料与步骤" name="recipe">
          <el-form label-width="100px"><el-form-item label="基准人数"><el-input-number v-model="form.content.baseServings" :min="1" :max="100" :precision="0" /></el-form-item></el-form>
          <div class="section-heading"><h3>食材用量</h3><el-button @click="addIngredient">添加用料</el-button></div>
          <div v-for="(line, index) in form.content.ingredients" :key="line.lineKey" class="ingredient-line">
            <div class="line-number">用料 {{ index + 1 }} <el-button link type="danger" @click="form.content.ingredients.splice(index, 1)">移除</el-button></div>
            <el-select v-model="line.ingredientId" filterable placeholder="选择食材">
              <el-option v-for="item in options.ingredients" :key="item.id" :value="item.id" :label="`${item.name} (${item.code})`" :disabled="item.status !== 'enabled'" /></el-select>
            <el-select v-model="line.quantityMode" @change="quantityChanged(line)"><el-option label="数字用量" value="numeric" /><el-option label="文本用量" value="text" /></el-select>
            <template v-if="line.quantityMode === 'numeric'">
              <el-input v-model="line.amount" placeholder="用量（正数）" />
              <el-select v-model="line.unitId" filterable placeholder="单位"><el-option v-for="unit in options.units" :key="unit.id" :value="unit.id" :label="unit.name" :disabled="unit.status !== 'enabled'" /></el-select>
              <el-checkbox v-model="line.scalable">按人数缩放</el-checkbox>
            </template>
            <el-input v-else v-model="line.amountText" maxlength="80" placeholder="例如：适量、少许" />
            <el-input v-model="line.purpose" maxlength="200" placeholder="用途（可选）：腌制、装饰等" />
          </div>
          <div class="section-heading"><h3>烹饪步骤</h3><el-button @click="addStep">添加步骤</el-button></div>
          <div v-for="(step, index) in form.content.steps" :key="step.stepKey" class="step-line">
            <div>步骤 {{ index + 1 }}
              <el-button link :disabled="index === 0" @click="moveStep(index, -1)">上移</el-button>
              <el-button link :disabled="index === form.content.steps.length - 1" @click="moveStep(index, 1)">下移</el-button>
              <el-button link type="danger" @click="form.content.steps.splice(index, 1)">移除</el-button>
            </div>
            <el-input v-model="step.instruction" type="textarea" maxlength="2000" placeholder="说明本步骤怎么做" />
            <div class="timer">建议计时（秒，可不填）<el-input-number v-model="step.timerSeconds" :min="1" :max="86400" :precision="0" /></div>
          </div>
          <el-input v-model="form.content.tips" type="textarea" maxlength="2000" placeholder="做菜提示（可选）" />
        </el-tab-pane>
        <el-tab-pane label="草稿预览" name="preview"><DishPreview :profile="draftPreviewProfile" :content="form.content" :options="options" :snapshot="false" /></el-tab-pane>
      </el-tabs>
      <el-alert v-if="saveError" type="error" :title="saveError" :closable="false" />
      <template #footer><el-button :disabled="saving || uploading" @click="closeEditor()">取消</el-button>
        <el-button v-if="conflict" :disabled="saving" @click="reloadEditing">重新读取</el-button>
        <el-button type="primary" :loading="saving" :disabled="conflict || uploading" @click="save">保存草稿</el-button></template>
    </el-dialog>

    <el-dialog v-model="detailsOpen" title="菜品详情与版本预览" width="min(900px, 96vw)" destroy-on-close>
      <template v-if="details !== undefined">
        <p>编码 {{ details.code }} · {{ statusLabel(details.status) }} · 编辑版本 {{ details.version }}</p>
        <el-tabs v-model="detailTab">
          <el-tab-pane label="工作草稿" name="draft">
            <el-alert v-if="details.validationErrors.length > 0" type="warning" title="草稿尚不能发布" :closable="false">
              <ul><li v-for="error in details.validationErrors" :key="error">{{ error }}</li></ul>
            </el-alert>
            <el-alert v-else title="草稿已通过完整性检查，发布时将再次校验目录状态" type="success" :closable="false" />
            <DishPreview :profile="details.profile" :content="details.content" :options="options" :snapshot="false" />
          </el-tab-pane>
          <el-tab-pane label="当前公开版本" name="current">
            <template v-if="details.currentRevision !== null">
              <p>版本 {{ details.currentRevision.revisionNo }} · 发布人 {{ details.currentRevision.publishedBy }} · {{ details.currentRevision.publishedAt }} UTC</p>
              <DishPreview :profile="details.currentRevision.profile" :content="details.currentRevision.content" :options="options" :snapshot="true" />
            </template><el-empty v-else description="尚未发布版本" />
          </el-tab-pane>
          <el-tab-pane label="历史版本" name="history">
            <el-select v-model="selectedRevisionId" placeholder="选择历史版本" style="width:100%;margin-bottom:20px">
              <el-option v-for="revision in revisions" :key="revision.id" :value="revision.id" :label="`版本 ${revision.revisionNo} · ${revision.profile.name} · ${revision.publishedAt} UTC`" /></el-select>
            <DishPreview v-if="selectedRevision !== undefined" :profile="selectedRevision.profile" :content="selectedRevision.content" :options="options" :snapshot="true" />
            <el-empty v-if="revisions.length === 0" description="暂无发布历史" />
          </el-tab-pane>
        </el-tabs>
      </template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { UploadRequestOptions, UploadRawFile } from 'element-plus'
import { listDishes, getDish, dishOptions, saveDish, publishDish, dishStatus, dishRevisions, uploadDishCover } from '@/api/dish'
import type { DishRecord, DishForm, DishOptions, DishQuery, DishRevision, IngredientLine, TagType } from '@/api/dish'
import DishPreview from './components/DishPreview.vue'
import useAppStore from '@/store/modules/app'
defineOptions({ name: 'Dish' })
const appStore = useAppStore()
const baseApi = import.meta.env.VITE_APP_BASE_API
const query = reactive<DishQuery>({ pageNum: 1, pageSize: 10, name: '', status: '', cuisine: '', foodType: '' })
const rows = ref<DishRecord[]>([]), total = ref(0), loading = ref(false), loadError = ref('')
const options = ref<DishOptions>({ tags: [], ingredients: [], units: [] }), optionsError = ref('')
const editor = ref(false), editingId = ref<string>(), form = ref<DishForm>(empty()), tab = ref('profile')
const saving = ref(false), uploading = ref(false), busy = ref(false), saveError = ref(''), conflict = ref(false)
const detailsOpen = ref(false), details = ref<DishRecord>(), detailTab = ref('draft'), revisions = ref<DishRevision[]>([]), selectedRevisionId = ref<string>()
const selectedRevision = computed(() => revisions.value.find(item => item.id === selectedRevisionId.value))
const extraTags = computed(() => options.value.tags.filter(item => !['cuisine', 'food_type'].includes(item.tagType)))
const draftPreviewProfile = computed(() => ({ ...form.value.profile, tags: options.value.tags.filter(item =>
  item.id === form.value.profile.cuisineTagId || item.id === form.value.profile.foodTypeTagId || form.value.profile.tagIds.includes(item.id)) }))
let original = '', sequence = 0
function empty(): DishForm {
  return { code: '', profile: { schemaVersion: 1, name: '', coverKey: '', cuisineTagId: null, foodTypeTagId: null, tagIds: [],
    difficulty: null, durationMinutes: null, caloriesKcal: null, calorieBasis: null, nutritionNote: '', tags: [] },
  content: { schemaVersion: 1, baseServings: null, ingredients: [], steps: [], tips: '' } }
}
function copy<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T }
function message(e: unknown): string { return e instanceof Error ? e.message : '操作失败，请重试' }
function tags(type: TagType) { return options.value.tags.filter(item => item.tagType === type) }
function tagName(id: string | null): string {
  if (id === null) return '未选择'
  const tag = options.value.tags.find(item => item.id === id)
  return tag === undefined ? `未知标签 ${id}` : tag.name
}
function statusLabel(status: DishRecord['status']): string { return { draft: '草稿', listed: '已上架', unlisted: '已下架' }[status] }
async function load(): Promise<void> {
  const current = ++sequence; loading.value = true; loadError.value = ''
  try { const result = await listDishes({ ...query }); if (current === sequence) { rows.value = result.rows; total.value = result.total } }
  catch (e) { if (current === sequence) { rows.value = []; total.value = 0; loadError.value = message(e) } }
  finally { if (current === sequence) loading.value = false }
}
async function loadOptions(): Promise<void> {
  optionsError.value = ''
  try { options.value = (await dishOptions()).data }
  catch (e) { optionsError.value = `选项加载失败：${message(e)}` }
}
function search(): void { query.pageNum = 1; void load() }
function reset(): void { Object.assign(query, { pageNum: 1, pageSize: 10, name: '', status: '', cuisine: '', foodType: '' }); void load() }
function start(data: DishForm, id?: string): void {
  form.value = copy(data); editingId.value = id; original = JSON.stringify(form.value)
  tab.value = 'profile'; saveError.value = ''; conflict.value = false; editor.value = true
}
async function create(): Promise<void> { await loadOptions(); if (optionsError.value === '') start(empty()) }
async function edit(id: string): Promise<void> {
  busy.value = true
  try { await loadOptions(); if (optionsError.value !== '') return; const data = (await getDish(id)).data
    start({ code: data.code, profile: data.profile, content: data.content, version: data.version }, id)
  } catch (e) { ElMessage.error(message(e)) } finally { busy.value = false }
}
async function closeEditor(done?: () => void): Promise<void> {
  if (saving.value || uploading.value) return
  if (JSON.stringify(form.value) !== original) {
    try { await ElMessageBox.confirm('放弃尚未保存的菜品和菜谱修改？', '未保存提示') } catch { return }
  }
  if (done !== undefined) done()
  else editor.value = false
}
async function reloadEditing(): Promise<void> {
  if (editingId.value === undefined) return
  try { await ElMessageBox.confirm('重新读取会放弃本地未保存的输入，是否继续？', '重新读取'); await edit(editingId.value) }
  catch (e) { if (e instanceof Error) saveError.value = e.message }
}
function addIngredient(): void {
  form.value.content.ingredients.push({ lineKey: crypto.randomUUID(), ingredientId: '', quantityMode: 'numeric',
    amount: null, unitId: null, amountText: null, purpose: '', scalable: true })
}
function quantityChanged(line: IngredientLine): void {
  line.amount = null; line.unitId = null; line.amountText = null; line.scalable = line.quantityMode === 'numeric'
}
function addStep(): void { form.value.content.steps.push({ stepKey: crypto.randomUUID(), sortOrder: form.value.content.steps.length + 1, instruction: '', timerSeconds: null }) }
function moveStep(index: number, delta: number): void {
  const items = form.value.content.steps; const target = index + delta
  if (target < 0 || target >= items.length) return
  const item = items.splice(index, 1)[0]; items.splice(target, 0, item)
}
function caloriesChanged(value: string): void {
  form.value.profile.caloriesKcal = value === '' ? null : value
  if (value === '') form.value.profile.calorieBasis = null
}
function beforeUpload(file: UploadRawFile): boolean {
  const valid = /\.(jpg|jpeg|png|webp)$/i.test(file.name) && file.size <= 5 * 1024 * 1024
  if (!valid) ElMessage.error('请选择不超过5MB的 JPG、PNG 或 WebP 图片')
  return valid
}
async function upload(request: UploadRequestOptions): Promise<void> {
  uploading.value = true
  try { const result = await uploadDishCover(request.file); form.value.profile.coverKey = result.fileName }
  catch (e) { ElMessage.error(message(e)) }
  finally { uploading.value = false }
}
async function save(): Promise<void> {
  if (saving.value || uploading.value || conflict.value) return
  saveError.value = ''
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(form.value.code)) { saveError.value = '编码须以小写字母开头，最多64位'; return }
  if (form.value.content.ingredients.some(line => line.ingredientId === '')) { saveError.value = '请为每一行用料选择食材，或移除空行'; tab.value = 'recipe'; return }
  saving.value = true
  // 步骤顺序以当前数组为准；ID 和十进制用量均原样提交，不转为浮点数。
  const payload = copy(form.value)
  payload.content.steps.forEach((step, index) => { step.sortOrder = index + 1 })
  try { await saveDish(editingId.value, payload); editor.value = false; ElMessage.success('草稿已保存'); await load() }
  catch (e) { saveError.value = message(e); conflict.value = saveError.value.includes('记录已被修改') }
  finally { saving.value = false }
}
async function preview(id: string): Promise<void> {
  busy.value = true
  try {
    const [record, history] = await Promise.all([getDish(id), dishRevisions(id)])
    await loadOptions(); details.value = record.data; revisions.value = history.data
    selectedRevisionId.value = undefined; detailTab.value = 'draft'; detailsOpen.value = true
  } catch (e) { ElMessage.error(message(e)) } finally { busy.value = false }
}
async function act(id: string, action: 'publish' | 'status'): Promise<void> {
  const row = rows.value.find(item => item.id === id)
  if (row === undefined || busy.value) return
  const target = row.status === 'listed' ? 'unlisted' : 'listed'
  const title = action === 'publish' ? '发布确认' : '上下架确认'
  const text = action === 'publish' ? '发布已保存的草稿为新版本？不会自动将下架菜品重新上架。' :
    target === 'listed' ? '上架当前发布版本？未发布的草稿修改不会出现在公开内容中。' : '确认下架？下架后不再用于新推荐，历史快照保留。'
  try { await ElMessageBox.confirm(text, title, { type: 'warning' }) } catch { return }
  busy.value = true
  try {
    if (action === 'publish') await publishDish(id, row.version)
    else await dishStatus(id, row.version, target)
    ElMessage.success('操作成功'); await load()
  } catch (e) {
    const text = message(e); ElMessageBox.alert(text, '操作未完成', { type: 'error' }).catch(() => {})
    if (text.includes('记录已被修改')) await load()
  } finally { busy.value = false }
}
onMounted(() => { void load(); void loadOptions() })
</script>
<style scoped>
.heading,.section-heading { display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap; }
.heading { margin-bottom:24px; } h2 { margin:0 0 10px; } p,.muted { color:#909399; } .muted { font-size:12px;overflow-wrap:anywhere; }
.search { padding:20px 16px 0;background:#f6f8fa;margin-bottom:20px; } .search .el-select { width:150px; }
.cover-thumb { width:90px;height:70px;margin:0 12px; } .profile-form { max-width:720px;padding-top:16px; }
.ingredient-line { display:grid;grid-template-columns:2fr 1.3fr 1fr 1fr;gap:12px;padding:16px;background:#f6f8fa;margin-bottom:12px; }
.line-number { grid-column:1/-1; } .step-line { padding:16px;border:1px solid #e5e7eb;margin-bottom:12px;border-radius:6px; }
.timer { display:flex;gap:12px;align-items:center;margin-top:10px;flex-wrap:wrap; }
@media(max-width:640px) { .ingredient-line { grid-template-columns:1fr; } .search :deep(.el-form-item) { display:flex; } .search :deep(.el-form-item__content) { min-width:0; } }
</style>
