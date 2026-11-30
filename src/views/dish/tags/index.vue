<template>
  <div class="app-container">
    <div class="heading"><div><h2>分类标签</h2><p>维护菜系、荤素、口味、场景和属性；标签与推荐角色分别管理。</p></div>
      <el-button v-hasPermi="['dish:tag:edit']" type="primary" @click="open()">新增标签</el-button></div>
    <el-form inline @submit.prevent="search">
      <el-form-item label="名称 / 编码"><el-input v-model="query.name" placeholder="搜索标签" clearable @keyup.enter="search" /></el-form-item>
      <el-form-item label="类型"><el-select v-model="query.type" style="width:160px"><el-option label="全部类型" value="" />
        <el-option v-for="(label, type) in types" :key="type" :label="label" :value="type" /></el-select></el-form-item>
      <el-button type="primary" @click="search">搜索</el-button>
      <el-button @click="reset">重置</el-button>
    </el-form>
    <el-alert v-if="loadError" type="error" :title="loadError" :closable="false"><el-button @click="load">重新加载</el-button></el-alert>
    <el-table v-loading="loading" :data="rows" row-key="id">
      <el-table-column prop="name" label="名称" min-width="140" />
      <el-table-column prop="code" label="编码" min-width="140" />
      <el-table-column label="类型" width="110"><template #default="{ row }">{{ typeLabel(row.tagType) }}</template></el-table-column>
      <el-table-column prop="sortOrder" label="排序" width="80" />
      <el-table-column prop="referenceCount" label="引用数" width="90" />
      <el-table-column label="状态" width="90"><template #default="{ row }">{{ row.status === 'enabled' ? '启用' : '停用' }}</template></el-table-column>
      <el-table-column label="操作" width="100"><template #default="{ row }">
        <el-button v-hasPermi="['dish:tag:edit']" link type="primary" @click="edit(row.id)">编辑</el-button>
      </template></el-table-column>
    </el-table>
    <pagination v-show="total > 0" :total="total" v-model:page="query.pageNum" v-model:limit="query.pageSize" @pagination="load" />
    <el-dialog v-model="visible" :title="editing === undefined ? '新增标签' : '编辑标签'" width="min(560px, 94vw)" :before-close="close" :close-on-click-modal="false" @closed="error = ''">
      <el-form label-width="85px">
        <el-form-item label="名称" required><el-input v-model="form.name" maxlength="80" /></el-form-item>
        <el-form-item label="编码" required><el-input v-model="form.code" :disabled="editing !== undefined" maxlength="64" /></el-form-item>
        <el-form-item label="类型" required><el-select v-model="form.tagType" :disabled="editing !== undefined">
          <el-option v-for="(label, type) in types" :key="type" :label="label" :value="type" /></el-select></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="form.sortOrder" :min="0" :max="9999" :precision="0" /></el-form-item>
        <el-form-item label="状态"><el-radio-group v-model="form.status"><el-radio value="enabled">启用</el-radio><el-radio value="disabled">停用</el-radio></el-radio-group></el-form-item>
      </el-form>
      <el-alert v-if="error" type="error" :title="error" :closable="false" />
      <template #footer><el-button :disabled="saving" @click="close()">取消</el-button>
        <el-button v-if="conflict" :disabled="saving" @click="reloadTag">重新读取</el-button>
        <el-button type="primary" :loading="saving" :disabled="conflict" @click="save">保存</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listDishTags, saveDishTag, dishOptions } from '@/api/dish'
import type { DishTag, TagForm, TagType } from '@/api/dish'
defineOptions({ name: 'DishTags' })
const types: Record<TagType, string> = { cuisine: '菜系', food_type: '荤素', taste: '口味', scene: '场景', attribute: '属性' }
const query = reactive({ pageNum: 1, pageSize: 10, name: '', type: '' })
const rows = ref<DishTag[]>([]), total = ref(0), loading = ref(false), loadError = ref('')
const visible = ref(false), editing = ref<string>(), saving = ref(false), error = ref(''), conflict = ref(false)
const form = ref<TagForm>(empty())
let original = '', sequence = 0
function empty(): TagForm { return { code: '', name: '', tagType: 'cuisine', status: 'enabled', sortOrder: 0 } }
function message(e: unknown): string { return e instanceof Error ? e.message : '操作失败，请重试' }
function typeLabel(type: TagType): string { return types[type] }
async function load(): Promise<void> {
  const current = ++sequence; loading.value = true; loadError.value = ''
  try {
    const result = await listDishTags({ ...query })
    if (current === sequence) { rows.value = result.rows; total.value = result.total }
  } catch (e) { if (current === sequence) { rows.value = []; total.value = 0; loadError.value = message(e) } }
  finally { if (current === sequence) loading.value = false }
}
function search(): void { query.pageNum = 1; void load() }
function reset(): void { Object.assign(query, { pageNum: 1, pageSize: 10, name: '', type: '' }); void load() }
function open(tag?: DishTag): void {
  editing.value = tag?.id
  form.value = tag === undefined ? empty() : { code: tag.code, name: tag.name, tagType: tag.tagType, status: tag.status, sortOrder: tag.sortOrder, version: tag.version }
  original = JSON.stringify(form.value); error.value = ''; conflict.value = false; visible.value = true
}
function edit(id: string): void { const tag = rows.value.find(item => item.id === id); if (tag !== undefined) open(tag) }
async function reloadTag(): Promise<void> {
  try {
    await ElMessageBox.confirm('重新读取会放弃本次未保存内容，是否继续？', '重新读取')
    const result = await dishOptions()
    const tag = result.data.tags.find(item => item.id === editing.value)
    if (tag === undefined) throw new Error('标签已不存在')
    open(tag)
  } catch (e) { if (e instanceof Error) error.value = e.message }
}
async function close(done?: () => void): Promise<void> {
  if (saving.value) return
  if (JSON.stringify(form.value) !== original) {
    try { await ElMessageBox.confirm('放弃未保存的标签修改？', '未保存提示') } catch { return }
  }
  if (done !== undefined) done()
  else visible.value = false
}
async function save(): Promise<void> {
  if (saving.value || conflict.value) return
  error.value = ''
  if (!form.value.name.trim() || !/^[a-z][a-z0-9_]{0,63}$/.test(form.value.code)) {
    error.value = '请填写名称和合法编码（小写字母开头，最多64位）'; return
  }
  saving.value = true
  try { await saveDishTag(editing.value, { ...form.value, name: form.value.name.trim() }); visible.value = false; ElMessage.success('标签已保存'); await load() }
  catch (e) { error.value = message(e); conflict.value = error.value.includes('记录已被修改') }
  finally { saving.value = false }
}
onMounted(load)
</script>
<style scoped>.heading { display:flex;justify-content:space-between;gap:16px;align-items:center;margin-bottom:24px;flex-wrap:wrap; } h2 { margin:0 0 8px; } p { color:#909399; }</style>
