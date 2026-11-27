<template>
  <div>
    <svg-icon icon-class="question" @click="goto" />
  </div>
</template>

<script setup lang="ts">
const url = ref<string>('https://github.com/Della0o0/what2eat-admin#readme')

function goto(): void {
  window.open(url.value, '_blank', 'noopener,noreferrer')
}
</script>
