import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const TABLET_USER_AGENT = /iPad|Tablet|PlayBook|Silk|Kindle|SM-T|SM-X|GT-P|Nexus 7|Nexus 10|Pixel Tablet|Lenovo Tab/i
const PHONE_USER_AGENT = /iPhone|iPod|Windows Phone|BlackBerry|BB10|Opera Mini/i

export function isPhoneDevice(
  nav = typeof navigator !== 'undefined' ? navigator : {},
  screen = typeof window !== 'undefined' ? window.screen : null,
) {
  const userAgent = nav.userAgent || ''
  if (TABLET_USER_AGENT.test(userAgent)) return false

  const explicitPhone = PHONE_USER_AGENT.test(userAgent)
  const androidPhone = /Android/i.test(userAgent) && /Mobile/i.test(userAgent)
  const mobileData = nav.userAgentData?.mobile === true
  const shortestSide = Math.min(screen?.width || Infinity, screen?.height || Infinity)
  const smallScreen = Number.isFinite(shortestSide) && shortestSide < 600

  // Les tablettes ne doivent jamais être contraintes, même avec un UA mobile.
  return explicitPhone || ((androidPhone || mobileData) && smallScreen)
}

export function getDeviceOrientation(win = typeof window !== 'undefined' ? window : null) {
  const width = win?.innerWidth
  const height = win?.innerHeight
  if (width > 0 && height > 0) return height >= width ? 'portrait' : 'landscape'

  const type = win?.screen?.orientation?.type || ''
  if (type.includes('portrait')) return 'portrait'
  if (type.includes('landscape')) return 'landscape'
  return 'portrait'
}

export async function lockDeviceOrientation(
  orientation,
  screen = typeof window !== 'undefined' ? window.screen : null,
) {
  if (typeof screen?.orientation?.lock !== 'function') return false
  try {
    await screen.orientation.lock(orientation)
    return true
  } catch {
    return false
  }
}

export function unlockDeviceOrientation(screen = typeof window !== 'undefined' ? window.screen : null) {
  if (typeof screen?.orientation?.unlock !== 'function') return false
  try {
    screen.orientation.unlock()
    return true
  } catch {
    return false
  }
}

export function useDeviceOrientation(portraitMode) {
  const isPhone = ref(false)
  const orientation = ref(getDeviceOrientation())
  const dismissed = ref(false)
  const lockError = ref(false)
  let portraitLock = false
  let editingLock = false
  let requestId = 0
  let mounted = false

  const promptMode = computed(() => (portraitMode.value ? 'portrait' : 'landscape'))
  const showPrompt = computed(() => {
    if (!isPhone.value || dismissed.value) return false
    return portraitMode.value ? orientation.value === 'landscape' : orientation.value === 'portrait'
  })

  function updateOrientation() {
    const nextOrientation = getDeviceOrientation()
    if (nextOrientation === orientation.value) return
    orientation.value = nextOrientation
    dismissed.value = false
    lockError.value = false
  }

  function releasePortraitLock() {
    if (!portraitLock) return
    unlockDeviceOrientation()
    portraitLock = false
  }

  function releaseEditingLock() {
    if (!editingLock) return
    unlockDeviceOrientation()
    editingLock = false
  }

  async function attemptLock(target, automatic = false) {
    if (!isPhone.value) return false
    const currentRequest = ++requestId
    const locked = await lockDeviceOrientation(target)
    if (!mounted || currentRequest !== requestId) return false

    if (!locked) {
      if (!automatic) lockError.value = true
      return false
    }

    lockError.value = false
    if (target === 'portrait') {
      portraitLock = true
      editingLock = false
    } else {
      editingLock = true
      portraitLock = false
    }
    return true
  }

  function requestOrientation() {
    dismissed.value = false
    return attemptLock(promptMode.value)
  }

  function dismissPrompt() {
    dismissed.value = true
    lockError.value = false
  }

  watch(portraitMode, async (portrait, previousPortrait) => {
    requestId += 1
    dismissed.value = false
    lockError.value = false
    updateOrientation()
    if (!isPhone.value) return

    if (portrait) {
      await attemptLock('portrait', true)
    } else if (previousPortrait) {
      releasePortraitLock()
    }
  })

  watch(orientation, (value) => {
    if (!isPhone.value) return
    dismissed.value = false
    lockError.value = false
    if (portraitMode.value && value === 'landscape') void attemptLock('portrait', true)
  })

  onMounted(() => {
    mounted = true
    isPhone.value = isPhoneDevice()
    updateOrientation()
    if (!isPhone.value) return

    window.addEventListener('resize', updateOrientation)
    window.addEventListener('orientationchange', updateOrientation)
    window.screen?.orientation?.addEventListener?.('change', updateOrientation)
    if (portraitMode.value) void attemptLock('portrait', true)
  })

  onBeforeUnmount(() => {
    mounted = false
    requestId += 1
    window.removeEventListener('resize', updateOrientation)
    window.removeEventListener('orientationchange', updateOrientation)
    window.screen?.orientation?.removeEventListener?.('change', updateOrientation)
    releasePortraitLock()
    releaseEditingLock()
  })

  return {
    isPhone,
    orientation,
    showPrompt,
    promptMode,
    lockError,
    requestOrientation,
    dismissPrompt,
  }
}
