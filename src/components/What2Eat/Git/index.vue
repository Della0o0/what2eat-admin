<template>
  <div>
    <svg-icon icon-class="github" @click="goto" />
  </div>
</template>

<script setup lang="ts">
const url = ref<string>('https://github.com/Della0o0/what2eat-admin')

function goto(): void {
  window.open(url.value, '_blank', 'noopener,noreferrer')
}
</script>
