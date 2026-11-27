<template>
  <div class="app-container catalog-page">
    <header class="catalog-heading">
      <div><h1>{{ title }}</h1><p>{{ description }}</p></div>
      <el-button v-hasPermi="[`catalog:${kind}:add`]" type="primary" icon="Plus"
        :disabled="loading || optionsLoading || optionsError" @click="openCreate">新增{{ title }}</el-button>
    </header>

    <el-form :inline="true" :model="query" class="catalog-search" @submit.prevent="search">
      <el-form-item label="名称 / 编码">
        <el-input v-model="query.name" placeholder="输入名称或编码" clearable maxlength="80" @keyup.enter="search" />
      </el-form-item>
      <el-form-item v-if="kind === 'ingredient'" label="采购分类">
        <el-select v-model="query.categoryId" clearable filterable :value-on-clear="''" placeholder="全部分类" style="width: 180px">
          <el-option v-for="item in options.categories" :key="item.id" :value="item.id" :label="optionLabel(item)" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" clearable :value-on-clear="''" placeholder="全部状态" style="width: 140px">
          <el-option label="启用" value="enabled" /><el-option label="停用" value="disabled" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" :loading="loading" @click="search">搜索</el-button>
        <el-button icon="Refresh" :disabled="loading" @click="resetSearch">重置</el-button>
      </el-form-item>
    </el-form>

    <el-alert v-if="listError" :title="listError" type="error" :closable="false" show-icon class="mb16">
      <el-button link type="primary" @click="load">重新加载</el-button>
    </el-alert>
    <el-alert v-if="optionsError" title="分类或单位加载失败，暂不能新增或编辑" type="error" :closable="false" show-icon class="mb16">
      <el-button link type="primary" @click="loadOptions">重新加载选项</el-button>
    </el-alert>

    <el-table v-loading="loading" :data="rows" row-key="id" :empty-text="listError ? '数据加载失败' : '暂无记录，点击右上角新增'">
      <el-table-column label="名称" prop="name" min-width="150" show-overflow-tooltip />
      <el-table-column label="编码" prop="code" min-width="150" show-overflow-tooltip />
      <el-table-column v-if="kind === 'ingredient'" label="采购分类" prop="categoryName" min-width="130" />
      <el-table-column v-if="kind === 'ingredient'" label="默认单位" prop="unitName" min-width="110" />
      <el-table-column v-if="kind === 'unit'" label="维度" min-width="100">
        <template #default="{ row }">{{ dimensionLabel(row.dimension) }}</template>
      </el-table-column>
      <el-table-column v-if="kind === 'unit'" label="换算规则" min-width="200">
        <template #default="{ row }">
          <span v-if="row.baseUnitId !== null">1 {{ row.name }} = {{ row.factorToBase }} {{ row.baseUnitName }}</span>
          <span v-else>仅相同单位合并</span>
        </template>
      </el-table-column>
      <el-table-column v-if="kind !== 'ingredient'" label="引用数" prop="referenceCount" width="90" />
      <el-table-column label="排序" prop="sortOrder" width="80" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="row.status === 'enabled' ? 'success' : 'info'">{{ statusLabel(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160" fixed="right">
        <template #default="{ row }">
          <el-button v-hasPermi="[`catalog:${kind}:edit`]" link type="primary"
            :disabled="busyId !== undefined || optionsLoading || optionsError" @click="openEdit(row.id)">编辑</el-button>
          <el-button v-hasPermi="[`catalog:${kind}:edit`]" link
            :type="row.status === 'enabled' ? 'warning' : 'success'"
            :loading="busyId === row.id" :disabled="busyId !== undefined || optionsLoading || optionsError"
            @click="toggleStatus(row.id)">{{ row.status === 'enabled' ? '停用' : '启用' }}</el-button>
        </template>
      </el-table-column>
    </el-table>
    <pagination v-show="total > 0" :total="total" v-model:page="query.pageNum"
      v-model:limit="query.pageSize" @pagination="load" />

    <el-dialog v-model="dialogOpen" :title="`${editingId === undefined ? '新增' : '编辑'}${title}`"
      width="min(580px, 94vw)" :close-on-click-modal="false" :close-on-press-escape="!saving"
      :show-close="!saving" :before-close="beforeClose" @closed="clearDialog">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="saving">
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="80" show-word-limit /></el-form-item>
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" :disabled="editingId !== undefined" maxlength="64" placeholder="例如 tomato，仅小写字母、数字和下划线" />
        </el-form-item>
        <template v-if="kind === 'ingredient'">
          <el-form-item label="采购分类" prop="categoryId">
            <el-select v-model="form.categoryId" filterable placeholder="请选择采购分类" style="width: 100%">
              <el-option v-for="item in options.categories" :key="item.id" :value="item.id" :label="optionLabel(item)"
                :disabled="item.status === 'disabled' && item.id !== form.categoryId" />
            </el-select>
          </el-form-item>
          <el-form-item label="默认单位" prop="defaultUnitId">
            <el-select v-model="form.defaultUnitId" filterable placeholder="请选择默认单位" style="width: 100%">
              <el-option v-for="item in options.units" :key="item.id" :value="item.id" :label="optionLabel(item)"
                :disabled="item.status === 'disabled' && item.id !== form.defaultUnitId" />
            </el-select>
          </el-form-item>
        </template>
        <template v-if="kind === 'unit'">
          <el-form-item label="单位维度" prop="dimension">
            <el-select v-model="form.dimension" :disabled="conversionLocked" @change="changeDimension">
              <el-option label="质量" value="mass" /><el-option label="体积" value="volume" />
              <el-option label="计数" value="count" /><el-option label="自定义" value="custom" />
            </el-select>
          </el-form-item>
          <template v-if="convertible">
            <el-form-item label="基准单位" prop="baseUnitId">
              <el-select v-model="form.baseUnitId" :disabled="conversionLocked" placeholder="请选择同维度基准单位">
                <el-option v-for="item in baseUnits" :key="item.id" :value="item.id" :label="optionLabel(item)"
                  :disabled="item.status === 'disabled' && item.id !== editingId" />
              </el-select>
            </el-form-item>
            <el-form-item label="换算系数" prop="factorToBase">
              <el-input v-model="form.factorToBase" :disabled="conversionLocked" placeholder="例如 1000，最多6位小数" />
            </el-form-item>
          </template>
          <el-alert class="mb16" :closable="false" type="info"
            :title="conversionLocked ? '单位已有引用，换算定义不可修改。' : '计数和自定义单位只按同单位合并，不配置个换克或勺换毫升。'" />
        </template>
        <el-form-item label="排序" prop="sortOrder">
          <el-input-number v-model="form.sortOrder" :min="0" :max="9999" :precision="0" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="form.status"><el-radio value="enabled">启用</el-radio><el-radio value="disabled">停用</el-radio></el-radio-group>
        </el-form-item>
        <el-form-item label="备注" prop="remark"><el-input v-model="form.remark" type="textarea" maxlength="500" show-word-limit /></el-form-item>
      </el-form>
      <p v-if="kind === 'ingredient'" class="form-hint">同名食材按编码区分，不会自动合并；忌口标签将在后续版本接入。</p>
      <el-alert v-if="saveError" :title="saveError" type="error" :closable="false" show-icon />
      <template #footer>
        <el-button :disabled="saving" @click="dialogOpen = false">取消</el-button>
        <el-button v-if="conflict" :disabled="saving" @click="reloadEditing">重新读取</el-button>
        <el-button type="primary" :loading="saving" :disabled="conflict || optionsError" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { getCatalog, getCatalogOptions, listCatalog, saveCatalog } from '@/api/catalog'
import type { CatalogForm, CatalogKind, CatalogOptions, CatalogQuery, CatalogRecord, CatalogStatus, UnitDimension } from '@/api/catalog'

const props = defineProps<{ kind: CatalogKind }>()
const title = computed(() => ({ ingredient: '标准食材', category: '采购分类', unit: '计量单位' })[props.kind])
const description = computed(() => ({
  ingredient: '维护统一的食材身份，为菜谱用料和采购清单提供基础数据。',
  category: '采购清单的分组目录；仍被启用食材引用时不能停用。',
  unit: '维护计量单位与明确的同维度换算；已有引用时保护换算定义。'
})[props.kind])
const query = reactive<CatalogQuery>({ pageNum: 1, pageSize: 10, name: '', status: '', categoryId: '' })
const rows = ref<CatalogRecord[]>([])
const total = ref(0)
const loading = ref(false)
const listError = ref('')
const options = ref<CatalogOptions>({ categories: [], units: [] })
const optionsLoading = ref(false)
const optionsError = ref(false)
const busyId = ref<string>()
const dialogOpen = ref(false)
const editingId = ref<string>()
const original = ref<CatalogRecord>()
const saving = ref(false)
const saveError = ref('')
const conflict = ref(false)
const formRef = ref<FormInstance>()

function emptyForm(): CatalogForm {
  const result: CatalogForm = { code: '', name: '', status: 'enabled', sortOrder: 0, remark: '' }
  if (props.kind === 'unit') result.dimension = 'count'
  return result
}
const form = ref<CatalogForm>(emptyForm())
const conversionLocked = computed(() => original.value !== undefined && original.value.referenceCount > 0)
const convertible = computed(() => form.value.dimension === 'mass' || form.value.dimension === 'volume')
const baseUnits = computed(() => options.value.units.filter(unit =>
  unit.dimension === form.value.dimension && unit.baseUnitId === unit.id && Number(unit.factorToBase) === 1))
const required = (message: string) => ({ required: true, message, trigger: 'change' })
const rules: FormRules = {
  code: [required('请输入编码'), { pattern: /^[a-z][a-z0-9_]{0,63}$/, message: '使用小写字母开头的编码，最多64位', trigger: 'blur' }],
  name: [required('请输入名称'), { validator: (_rule, value, callback) => {
    if (typeof value !== 'string' || value.trim().length === 0) callback(new Error('名称不能全为空格'))
    else callback()
  }, trigger: 'blur' }],
  categoryId: [required('请选择采购分类')], defaultUnitId: [required('请选择默认单位')],
  dimension: [required('请选择维度')], baseUnitId: [required('请选择基准单位')],
  factorToBase: [required('请输入换算系数'), { validator: (_rule, value, callback) => {
    if (!/^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$/.test(String(value)) || Number(value) <= 0) {
      callback(new Error('须大于0，最多12位整数和6位小数'))
    } else callback()
  }, trigger: 'blur' }],
  sortOrder: [required('请输入排序')], status: [required('请选择状态')]
}

function dimensionLabel(dimension: UnitDimension | null): string {
  if (dimension === null) return ''
  return { mass: '质量', volume: '体积', count: '计数', custom: '自定义' }[dimension]
}
function statusLabel(status: CatalogStatus): string { return status === 'enabled' ? '启用' : '停用' }
function optionLabel(item: CatalogRecord): string {
  return `${item.name} (${item.code})${item.status === 'disabled' ? ' · 已停用' : ''}`
}
function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return '请求失败，请重试'
}
let requestVersion = 0
async function load(): Promise<void> {
  const current = ++requestVersion
  loading.value = true
  listError.value = ''
  try {
    const response = await listCatalog(props.kind, { ...query })
    if (current !== requestVersion) return
    rows.value = response.rows
    total.value = response.total
  } catch (error) {
    if (current !== requestVersion) return
    rows.value = []
    total.value = 0
    listError.value = errorMessage(error)
  } finally {
    if (current === requestVersion) loading.value = false
  }
}
async function loadOptions(): Promise<void> {
  optionsLoading.value = true
  optionsError.value = false
  try { options.value = (await getCatalogOptions()).data }
  catch { optionsError.value = true }
  finally { optionsLoading.value = false }
}
function search(): void { query.pageNum = 1; void load() }
function resetSearch(): void {
  Object.assign(query, { pageNum: 1, pageSize: 10, name: '', status: '', categoryId: '' })
  void load()
}
function clearDialog(): void {
  editingId.value = undefined
  original.value = undefined
  form.value = emptyForm()
  saveError.value = ''
  conflict.value = false
  formRef.value?.clearValidate()
}
async function openCreate(): Promise<void> {
  await loadOptions()
  if (optionsError.value) return
  clearDialog()
  dialogOpen.value = true
}
function toForm(record: CatalogRecord): CatalogForm {
  const result: CatalogForm = {
    code: record.code, name: record.name, status: record.status,
    sortOrder: record.sortOrder, remark: record.remark, version: record.version
  }
  if (props.kind === 'ingredient') {
    if (record.categoryId === null || record.defaultUnitId === null) throw new Error('食材关联数据缺失，请联系管理员')
    result.categoryId = record.categoryId
    result.defaultUnitId = record.defaultUnitId
  }
  if (props.kind === 'unit') {
    if (record.dimension === null) throw new Error('单位维度缺失，请联系管理员')
    result.dimension = record.dimension
    if (record.baseUnitId !== null) result.baseUnitId = record.baseUnitId
    if (record.factorToBase !== null) result.factorToBase = record.factorToBase
  }
  return result
}
async function readEditing(id: string): Promise<void> {
  const response = await getCatalog(props.kind, id)
  form.value = toForm(response.data)
  original.value = response.data
  editingId.value = response.data.id
  conflict.value = false
  saveError.value = ''
  await nextTick()
  formRef.value?.clearValidate()
}
async function openEdit(id: string): Promise<void> {
  busyId.value = id
  try {
    await loadOptions()
    if (optionsError.value) return
    await readEditing(id)
    dialogOpen.value = true
  } catch (error) { ElMessage.error(errorMessage(error)) }
  finally { busyId.value = undefined }
}
async function reloadEditing(): Promise<void> {
  if (editingId.value === undefined) return
  saving.value = true
  try { await readEditing(editingId.value) }
  catch (error) { saveError.value = errorMessage(error) }
  finally { saving.value = false }
}
function changeDimension(): void {
  form.value.baseUnitId = undefined
  form.value.factorToBase = undefined
  formRef.value?.clearValidate(['baseUnitId', 'factorToBase'])
}
function beforeClose(done: () => void): void { if (!saving.value) done() }
async function submit(): Promise<void> {
  if (saving.value || conflict.value || formRef.value === undefined) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  saveError.value = ''
  try {
    const payload = { ...form.value, name: form.value.name.trim() }
    const response = await saveCatalog(props.kind, editingId.value, payload)
    dialogOpen.value = false
    if (response.duplicateName) ElMessage.warning('保存成功，存在同名记录，请核对编码；系统不会自动合并。')
    else ElMessage.success('保存成功')
    await Promise.all([load(), loadOptions()])
  } catch (error) {
    saveError.value = errorMessage(error)
    conflict.value = saveError.value.includes('记录已被修改')
  } finally { saving.value = false }
}
async function toggleStatus(id: string): Promise<void> {
  const row = rows.value.find(record => record.id === id)
  if (row === undefined) {
    ElMessage.warning('列表已变化，请重新加载后操作')
    return
  }
  try {
    await ElMessageBox.confirm(`确认${row.status === 'enabled' ? '停用' : '启用'}“${row.name}”？引用关系将在保存时校验。`, '状态确认', { type: 'warning' })
  } catch { return }
  busyId.value = row.id
  try {
    // Keep the listed version. Concurrent changes must be reported, never silently overwritten.
    const payload = toForm(row)
    payload.status = row.status === 'enabled' ? 'disabled' : 'enabled'
    await saveCatalog(props.kind, row.id, payload)
    ElMessage.success('状态已更新')
  } catch (error) { ElMessage.error(errorMessage(error)) }
  finally {
    busyId.value = undefined
    await Promise.all([load(), loadOptions()])
  }
}
onMounted(() => { void Promise.all([load(), loadOptions()]) })
</script>

<style scoped lang="scss">
.catalog-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
  h1 { margin: 0 0 8px; font-size: 22px; font-weight: 600; }
  p { margin: 0; color: var(--el-text-color-secondary); line-height: 1.6; }
}
.catalog-search { padding: 16px 16px 0; background: var(--el-fill-color-light); margin-bottom: 20px; border-radius: 4px; }
.mb16 { margin-bottom: 16px; }
.form-hint { color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.6; }
@media (max-width: 600px) {
  .catalog-heading { align-items: flex-start; flex-direction: column; gap: 12px; }
  .catalog-search { padding: 12px 12px 0; }
}
</style>
