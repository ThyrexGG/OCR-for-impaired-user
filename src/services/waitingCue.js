/**
 * Scanning progress sound player.
 * Lazily buffers /sounds/loading_slow.wav (full track, cached once by Service Worker)
 * and routes it through a soft compressor + gain boost so the intro isn't quieter than desktop players.
 */
let cueAudio = null
let audioCtx = null
let gainNode = null
let fadeInterval = null
let isCueActive = false

// Adjustable sound speed: 1.0 = natural speed (loading_slow.wav is already slow-paced)
export const SCAN_SOUND_SPEED = 1.0
// Gain boost (1.65 = ~+4.3 dB) lifts the soft opening 5s to match the track body without clipping
const CUE_GAIN_BOOST = 1.65

// Initialize audio element lazily (preload='none' until idle or first gesture)
export const getWaitingAudio = () => {
  if (typeof Audio === 'undefined') return null
  if (!cueAudio) {
    try {
      cueAudio = new Audio('/sounds/loading_slow.wav?v=1')
      cueAudio.preload = 'none'
      cueAudio.loop = true
      cueAudio.volume = 1.0
      cueAudio.playbackRate = SCAN_SOUND_SPEED
      cueAudio.preservesPitch = true
    } catch (_) {}
  }
  return cueAudio
}

// Attach Web Audio Gain + DynamicsCompressor once so volume can exceed HTMLAudio 1.0 safely
const ensureAudioBoostGraph = (audio) => {
  if (typeof window === 'undefined' || gainNode) return
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    audioCtx = new AudioContextClass()
    const source = audioCtx.createMediaElementSource(audio)
    gainNode = audioCtx.createGain()
    gainNode.gain.value = CUE_GAIN_BOOST

    const compressor = audioCtx.createDynamicsCompressor()
    compressor.threshold.value = -6
    compressor.knee.value = 12
    compressor.ratio.value = 4
    compressor.attack.value = 0.003
    compressor.release.value = 0.15

    source.connect(gainNode)
    gainNode.connect(compressor)
    compressor.connect(audioCtx.destination)
  } catch (_) {
    // Fall back silently to plain HTMLAudio if Web Audio routing is unavailable
  }
}

// Lazy-preload and buffer audio on idle or first user gesture
export const preloadWaitingAudio = () => {
  const audio = getWaitingAudio()
  if (audio && audio.paused && audio.readyState === 0) {
    try {
      audio.preload = 'auto'
      audio.load()
    } catch (_) {}
  }
}

export const startWaitingCue = () => {
  const audio = getWaitingAudio()
  if (!audio) return

  isCueActive = true

  if (fadeInterval) {
    clearInterval(fadeInterval)
    fadeInterval = null
  }

  ensureAudioBoostGraph(audio)
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  if (gainNode) {
    gainNode.gain.value = CUE_GAIN_BOOST
  }

  try {
    audio.volume = 1.0
    audio.playbackRate = SCAN_SOUND_SPEED
    audio.preservesPitch = true
    audio.currentTime = 0
    const played = audio.play()
    if (played && typeof played.then === 'function') {
      played.then(() => {
        // Guard against fast OCR / cache hits stopping before play() resolves
        if (!isCueActive) {
          audio.pause()
          audio.currentTime = 0
        }
      }).catch((err) => {
        console.warn('[waitingCue] Autoplay policy or playback error:', err)
      })
    }
  } catch (err) {
    console.warn('[waitingCue] Play failed:', err)
  }
}

export const stopWaitingCue = (immediate = false) => {
  isCueActive = false
  const audio = cueAudio
  if (!audio) return

  if (fadeInterval) {
    clearInterval(fadeInterval)
    fadeInterval = null
  }

  if (immediate) {
    try {
      audio.pause()
      audio.currentTime = 0
      audio.volume = 1.0
      if (gainNode) gainNode.gain.value = CUE_GAIN_BOOST
    } catch (_) {}
    return
  }

  // Smooth 120ms quick fade-out
  try {
    const step = audio.volume / 6
    fadeInterval = setInterval(() => {
      if (audio.volume > step) {
        audio.volume -= step
      } else {
        clearInterval(fadeInterval)
        fadeInterval = null
        audio.pause()
        audio.currentTime = 0
        audio.volume = 1.0
        if (gainNode) gainNode.gain.value = CUE_GAIN_BOOST
      }
    }, 20)
  } catch (_) {
    try {
      audio.pause()
      audio.currentTime = 0
      audio.volume = 1.0
      if (gainNode) gainNode.gain.value = CUE_GAIN_BOOST
    } catch (_) {}
  }
}

/**
 * Modern dual-tone signal chime played before TTS speech begins.
 * Gives user a clear indication that reading is about to start.
 */
export const playTtsStartChime = () => {
  if (typeof window === 'undefined') return
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    const ctx = audioCtx || new AudioContextClass()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const now = ctx.currentTime

    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()

    // Gentle upward chime (D5 587Hz -> A5 880Hz)
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(587.33, now)
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12)

    osc2.type = 'triangle'
    osc2.frequency.setValueAtTime(880, now + 0.05)

    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26)

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(ctx.destination)

    osc1.start(now)
    osc2.start(now + 0.05)
    osc1.stop(now + 0.26)
    osc2.stop(now + 0.26)
  } catch (_) {}
}
