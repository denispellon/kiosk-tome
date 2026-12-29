<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import { useDocumentState } from '../composables/useDocumentState'
import { useTranslation } from '../utils/traduction'

const emit = defineEmits(['close'])
const { state } = useDocumentState()
const { t, language } = useTranslation()

function onKeydown(event) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="schema-modal-backdrop" :lang="language" @click.self="emit('close')">
    <section class="schema-modal header-footer-modal" role="dialog" aria-modal="true" aria-labelledby="header-footer-title">
      <header class="schema-modal-header">
        <h2 id="header-footer-title">{{ t('headerFooter.title') }}</h2>
        <button class="btn btn-chip" type="button" @click="emit('close')">{{ t('common.close') }}</button>
      </header>

      <div class="schema-modal-body header-footer-modal-body">
        <section class="header-footer-section" aria-labelledby="hf-header-title">
          <span class="sb-label" id="hf-header-title">{{ t('headerFooter.header') }}</span>
          <div class="sb-row">
            <div class="sb-item">
              <label for="hf-hl">{{ t('common.left') }}</label>
              <input id="hf-hl" v-model="state.styles.headerLeft" type="text" />
            </div>
            <div class="sb-item">
              <label for="hf-hc">{{ t('common.center') }}</label>
              <input id="hf-hc" v-model="state.styles.headerCenter" type="text" />
            </div>
            <div class="sb-item">
              <label for="hf-hr">{{ t('common.right') }}</label>
              <input id="hf-hr" v-model="state.styles.headerRight" type="text" />
            </div>
          </div>
          <label class="sb-check">
            <input v-model="state.styles.hideHeaderOnFirstPage" type="checkbox" />
            <span>{{ t('headerFooter.hideHeaderFirstPage') }}</span>
          </label>
        </section>

        <section class="header-footer-section" aria-labelledby="hf-footer-title">
          <span class="sb-label" id="hf-footer-title">{{ t('headerFooter.footer') }}</span>
          <div class="sb-row">
            <div class="sb-item">
              <label for="hf-fl">{{ t('common.left') }}</label>
              <input id="hf-fl" v-model="state.styles.footerLeft" type="text" />
            </div>
            <div class="sb-item">
              <label for="hf-fc">{{ t('common.center') }}</label>
              <input id="hf-fc" v-model="state.styles.footerCenter" type="text" />
            </div>
            <div class="sb-item">
              <label for="hf-fr">{{ t('common.right') }}</label>
              <input id="hf-fr" v-model="state.styles.footerRight" type="text" :placeholder="t('headerFooter.paginationPlaceholder')" />
            </div>
          </div>
          <label class="sb-check">
            <input v-model="state.styles.showPageNumber" type="checkbox" />
            <span>{{ t('headerFooter.pageNumber', { page: 'X', pages: 'Y' }) }}</span>
          </label>
          <label class="sb-check">
            <input v-model="state.styles.hideFooterOnFirstPage" type="checkbox" />
            <span>{{ t('headerFooter.hideFooterFirstPage') }}</span>
          </label>
        </section>
      </div>

      <footer class="schema-modal-footer">
        <button class="btn btn-primary" type="button" @click="emit('close')">{{ t('common.close') }}</button>
      </footer>
    </section>
  </div>
</template>
