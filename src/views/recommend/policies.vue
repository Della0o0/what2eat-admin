<template><el-tabs v-model="tab" class="policy-tabs" :before-leave="beforeTab"><el-tab-pane label="推荐约束" name="policy" lazy><ConfigManager ref="manager" v-if="tab === 'policy'" kind="policy"/></el-tab-pane><el-tab-pane label="结构化忌口" name="dietary" lazy><ConfigManager ref="manager" v-if="tab === 'dietary'" kind="dietary"/></el-tab-pane></el-tabs></template>
<script setup lang="ts">
import { ref } from 'vue'
import ConfigManager from './ConfigManager.vue'
defineOptions({ name: 'RecommendationPolicies' })
const tab = ref('policy')
const manager = ref<InstanceType<typeof ConfigManager> | null>(null)
async function beforeTab() { if(manager.value === null) return true; return await manager.value.canLeave() }
</script>
<style scoped>.policy-tabs { padding:16px }</style>
