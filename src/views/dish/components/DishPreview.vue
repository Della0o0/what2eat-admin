<template>
  <article class="dish-preview">
    <el-image v-if="profile.coverKey" class="cover" :src="baseApi + profile.coverKey" fit="cover">
      <template #error><span>封面加载失败</span></template>
    </el-image>
    <h2>{{ profile.name === '' ? '未填写菜名' : profile.name }}</h2>
    <p>耗时 {{ profile.durationMinutes }} 分钟 · 难度 {{ profile.difficulty }} 星 · 基准 {{ content.baseServings }} 人份</p>
    <div><el-tag v-for="tag in displayedTags" :key="tag.id" class="tag">{{ tag.name }}</el-tag></div>
    <p v-if="profile.caloriesKcal !== null">
      热量 {{ profile.caloriesKcal }} kcal / {{ profile.calorieBasis === 'per_serving' ? '每份' : '每100克' }}
    </p>
    <p>{{ profile.nutritionNote }}</p>
    <h3>用料</h3>
    <p v-for="line in content.ingredients" :key="line.lineKey">
      {{ ingredientName(line) }}：
      {{ line.quantityMode === 'numeric' ? `${line.amount === null ? '未填用量' : line.amount} ${unitName(line)}` : line.amountText }}
      <small>{{ line.purpose }}</small>
    </p>
    <h3>烹饪步骤</h3>
    <ol><li v-for="step in content.steps" :key="step.stepKey">{{ step.instruction }}
      <small v-if="step.timerSeconds !== null">（建议计时 {{ step.timerSeconds }} 秒）</small>
    </li></ol>
    <p>{{ content.tips }}</p>
  </article>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import type { DishProfile, RecipeContent, IngredientLine, DishOptions } from '@/api/dish'
const props = defineProps<{ profile: DishProfile; content: RecipeContent; options: DishOptions; snapshot: boolean }>()
const baseApi = import.meta.env.VITE_APP_BASE_API
const displayedTags = computed(() => {
  if (props.snapshot) return props.profile.tags
  return props.options.tags.filter(tag => tag.id === props.profile.cuisineTagId ||
    tag.id === props.profile.foodTypeTagId || props.profile.tagIds.includes(tag.id))
})
// 草稿名称明确取实时目录；发布预览明确取不可变快照，不互相回退。
function ingredientName(line: IngredientLine): string {
  if (props.snapshot) return typeof line.ingredientName === 'string' ? line.ingredientName : '快照未记录食材名称'
  const ingredient = props.options.ingredients.find(item => item.id === line.ingredientId)
  return ingredient === undefined ? '食材未选择或不存在' : ingredient.name
}
function unitName(line: IngredientLine): string {
  if (props.snapshot) return typeof line.unitName === 'string' ? line.unitName : ''
  const unit = props.options.units.find(item => item.id === line.unitId)
  return unit === undefined ? '' : unit.name
}
</script>
<style scoped>
.cover { width: 100%; max-width: 480px; height: 240px; border-radius: 8px; }
.tag { margin: 0 6px 6px 0; } li { margin-bottom: 12px; white-space: pre-wrap; }
p { white-space: pre-wrap; overflow-wrap: anywhere; } small { color: #777; }
</style>
