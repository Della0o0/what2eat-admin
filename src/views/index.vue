<template>
  <div class="app-container workspace">
    <header class="workspace-header">
      <img :src="logo" alt="" width="48" height="48" />
      <h1>What2Eat <span>管理后台</span></h1>
    </header>

    <section class="workspace-section">
      <h2>账号与权限</h2>
      <nav class="workspace-links" aria-label="账号与权限">
        <router-link to="/user/profile">
          <el-icon><User /></el-icon>
          <span>个人中心</span>
          <el-icon class="link-arrow"><ArrowRight /></el-icon>
        </router-link>
        <router-link v-hasPermi="['system:user:list']" to="/system/user">
          <el-icon><UserFilled /></el-icon>
          <span>用户管理</span>
          <el-icon class="link-arrow"><ArrowRight /></el-icon>
        </router-link>
        <router-link v-hasPermi="['system:role:list']" to="/system/role">
          <el-icon><Lock /></el-icon>
          <span>角色管理</span>
          <el-icon class="link-arrow"><ArrowRight /></el-icon>
        </router-link>
        <router-link v-hasPermi="['system:menu:list']" to="/system/menu">
          <el-icon><Menu /></el-icon>
          <span>菜单管理</span>
          <el-icon class="link-arrow"><ArrowRight /></el-icon>
        </router-link>
      </nav>
    </section>
  </div>
</template>

<script setup lang="ts" name="Index">
import { ArrowRight, Lock, Menu, User, UserFilled } from '@element-plus/icons-vue'
import logo from '@/assets/logo/logo.svg'
</script>

<style scoped lang="scss">
.workspace {
  max-width: 1120px;
  margin: 0 auto;
  padding: 32px 24px;
}

.workspace-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 32px;

  h1 {
    margin: 0;
    font-size: 24px;
    line-height: 1.4;
    overflow-wrap: anywhere;

    span {
      display: inline-block;
      font-size: 16px;
      font-weight: 400;
      color: var(--el-text-color-secondary);
    }
  }
}

.workspace-section {
  border-top: 1px solid var(--el-border-color);
  padding-top: 24px;

  h2 {
    margin: 0 0 16px;
    font-size: 16px;
    font-weight: 600;
  }
}

.workspace-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 32px;

  a {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 64px;
    padding: 12px 0;
    color: var(--el-text-color-primary);
    border-bottom: 1px solid var(--el-border-color-light);

    &:hover {
      color: var(--el-color-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: 2px;
    }
  }

  .link-arrow {
    margin-left: auto;
  }
}

@media (max-width: 600px) {
  .workspace {
    padding: 24px 16px;
  }

  .workspace-links {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
