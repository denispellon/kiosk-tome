import { ref } from 'vue'

// Référence partagée vers la zone de saisie active (textarea de l'onglet
// Markdown). Permet à la barre d'outils globale d'appliquer le formatage.
const target = ref(null)

export function useEditorTarget() {
  return {
    setTarget: (el) => {
      target.value = el
    },
    getTarget: () => target.value,
  }
}
