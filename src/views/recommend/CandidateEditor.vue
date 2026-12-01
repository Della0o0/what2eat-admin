<template>
  <el-dialog :model-value="modelValue" title="候选菜品与默认角色" width="680px" :before-close="close" :close-on-click-modal="false" append-to-body>
    <el-alert title="先选择已发布菜品，再配置候选角色；上架后才参与推荐。可清空候选集合解除关联。" type="info" :closable="false"/>
    <el-alert v-if="error" :title="error" type="error" :closable="false"><el-button v-if="dishId !== ''" link :disabled="saving" @click="refresh">重新读取</el-button></el-alert>
    <el-form label-width="110px" class="candidate-form" :disabled="saving">
      <el-form-item label="菜品"><el-select :model-value="dishId" filterable placeholder="选择公开菜品" @change="selectDish"><el-option v-for="dish in options.dishes" :key="dish.id" :label="`${dish.name}（${dish.status === 'listed' ? '上架' : '未上架'}）`" :value="dish.id"/></el-select></el-form-item>
      <template v-if="assignment !== null"><el-form-item label="候选角色"><el-select v-model="assignment.roleIds" multiple @change="rolesChanged"><el-option v-for="role in options.role" :key="role.id" :label="role.name" :value="role.id" :disabled="role.status !== 'enabled'"/></el-select></el-form-item>
        <el-form-item label="默认角色"><el-select v-model="assignment.defaultRoleId" clearable @clear="assignment.defaultRoleId = null"><el-option v-for="role in selectedRoles" :key="role.id" :label="role.name" :value="role.id"/></el-select></el-form-item><el-form-item label="当前版本">{{ assignment.version }}</el-form-item></template>
    </el-form>
    <div v-if="loading">正在读取候选配置…</div>
    <template #footer><el-button :disabled="saving" @click="close()">关闭</el-button><el-button type="primary" :loading="saving" :disabled="assignment === null || conflict || loading" @click="save">保存候选配置</el-button></template>
  </el-dialog>
</template>
<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { getAssignment, saveAssignment } from '@/api/recommend'
import type { RuleOptions, Assignment } from '@/api/recommend'
const props = defineProps<{ modelValue: boolean; options: RuleOptions }>(); const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [] }>()
const dishId = ref(''); const assignment = ref<Assignment | null>(null); const baseline = ref(''); const loading = ref(false); const saving = ref(false); const conflict = ref(false); const error = ref(''); let sequence = 0
const selectedRoles = computed(() => assignment.value === null ? [] : props.options.role.filter(r => assignment.value!.roleIds.includes(r.id)))
const dirty = computed(() => assignment.value !== null && JSON.stringify(assignment.value) !== baseline.value)
async function discard() { if (!dirty.value) return true; try { await ElMessageBox.confirm('放弃未保存的候选角色配置？', '未保存内容', { type: 'warning' }); return true } catch { return false } }
async function fetchAssignment(id: string) {
  const current = ++sequence; assignment.value = null; loading.value = true; error.value = ''; conflict.value = false
  try { const res = await getAssignment(id); if (current === sequence) { assignment.value = res.data; baseline.value = JSON.stringify(res.data) } }
  catch(e) { if (current === sequence) error.value = e instanceof Error ? e.message : '读取失败，请重试' }
  finally { if(current === sequence) loading.value = false }
}
async function selectDish(id: string) { if(saving.value || !(await discard())) return; dishId.value = id; await fetchAssignment(id) }
async function refresh() { if(await discard()) await fetchAssignment(dishId.value) }
function rolesChanged() { if(assignment.value !== null && !assignment.value.roleIds.includes(assignment.value.defaultRoleId as string)) assignment.value.defaultRoleId = null }
async function save() {
  if(assignment.value === null || saving.value || conflict.value) return
  saving.value = true; error.value = ''
  try { const res = await saveAssignment(JSON.parse(JSON.stringify(assignment.value))); assignment.value = res.data; baseline.value = JSON.stringify(res.data); ElMessage.success('候选配置已保存'); emit('saved') }
  catch(e) { error.value = e instanceof Error ? e.message : '保存失败，请重试'; conflict.value = error.value.includes('记录已被修改') }
  finally { saving.value = false }
}
async function close(done?: () => void) { if(saving.value || !(await discard())) return; ++sequence; assignment.value = null; emit('update:modelValue', false); if(done !== undefined) done() }
watch(() => props.modelValue, (visible) => { if(visible) { ++sequence; dishId.value = ''; assignment.value = null; error.value = ''; conflict.value = false; loading.value = false } })
onBeforeRouteLeave(async () => { if(saving.value) return false; return await discard() })
onBeforeUnmount(() => { ++sequence })
</script>
<style scoped>.candidate-form { margin-top:20px }.el-select { width:100% }</style>
