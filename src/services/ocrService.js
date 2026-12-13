/**
 * OCR Recognition Service (Port & Strategy Adapter)
 * Conforms to .agents/ProjectInstruction.md §5.2 & §5.7
 * 
 * SOLID Principles applied:
 * - Single Responsibility: Coordinates recognition, caching, and engine selection.
 * - Dependency Inversion: UI depends on this abstract service, not concrete Vision SDKs.
 * - Open/Closed: Concrete providers plug in via extractDocumentText.
 * 
 * Note: Never silently falls back to mock sample datasets. 
 * Real OCR errors are preserved and honestly reported to the user.
 */

import { extractDocumentText } from './ocr'
import { postProcessKhmerOcr } from './khmerOcrCorrector'
import { getFileFingerprint, getOcrCache, setOcrCache } from './cache'
import { CLOUD_API_AVAILABLE } from './cloudApi'
import { t, currentLang } from './i18n'
import { SCAN_ERRORS, ScanError, classifyScanError, getScanError } from './scanErrors'

// What went wrong and what to do, localized for the current interface language
const scanFailure = (kind, lang) => {
  const activeLang = lang || (currentLang?.value === 'en' ? 'en' : 'km')
  const localized = getScanError(kind, activeLang)
  return {
    ok: false,
    error: {
      kind,
      code: kind,
      title: localized.title,
      say: localized.say,
      tips: localized.tips,
      retry: localized.retry,
      message: `${localized.title}. ${localized.say}`
    }
  }
}

const USER_ENGINE_SETTINGS = false
const OCR_HARD_TIMEOUT_MS = 45000

class OcrService {
  /**
   * Determine available OCR provider configuration from localStorage and environment
   */
  getProviderConfig() {
    // Same as the app: Settings no longer offers a scan engine or keys, so saved ones are ignored and every
    // scan goes through the api/ocr proxy (Google Vision). true brings the user's own choice back.
    if (!USER_ENGINE_SETTINGS && CLOUD_API_AVAILABLE) {
      return { provider: 'google-vision', googleApiKey: '', googleEndpoint: '', azureApiKey: '', azureEndpoint: '' }
    }
    // Keys come only from the user's own Settings entries. With none, Google
    // Vision runs through the api/ocr serverless proxy (keys stay server-side).
    const storedOcrEngine = (typeof window !== 'undefined' && localStorage.getItem('songkhem_ocr_engine')) ||
      (CLOUD_API_AVAILABLE ? 'google-vision' : 'tesseract')
    const googleApiKey = (typeof window !== 'undefined' && localStorage.getItem('songkhem_google_api_key')) || ''
    const googleEndpoint = (typeof window !== 'undefined' && localStorage.getItem('songkhem_google_endpoint')) || ''
    const azureApiKey = (typeof window !== 'undefined' && localStorage.getItem('songkhem_azure_vision_key')) || ''
    const azureEndpoint = (typeof window !== 'undefined' && localStorage.getItem('songkhem_azure_vision_endpoint')) || ''

    return {
      provider: storedOcrEngine,
      googleApiKey,
      googleEndpoint,
      azureApiKey,
      azureEndpoint
    }
  }

  /**
   * Recognize text from an image or document file
   * @param {File} file
   * @param {Object} options - e.g. { onProgress }
   * @returns {Promise<{ ok: true, data: { text: string, cached: boolean, wordsCount: number, fingerprint: string } } | { ok: false, error: { message: string, code: string } }>}
   */
  async recognize(file, options = {}) {
    if (!file) {
      return scanFailure('bad_file')
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return scanFailure('offline')
    }

    // 1. Check Cache first (Fingerprint match)
    let fingerprint = ''
    try {
      fingerprint = await getFileFingerprint(file)
      const cachedText = getOcrCache(fingerprint)
      if (cachedText) {
        const refinedCached = postProcessKhmerOcr(cachedText)
        const wordsCount = refinedCached.trim().split(/\s+/).filter(Boolean).length
        if (options.onProgress) options.onProgress(100)
        return {
          ok: true,
          data: {
            text: refinedCached,
            cached: true,
            wordsCount,
            fingerprint
          }
        }
      }
    } catch {
      // Proceed without cache
    }

    // 2. Execute via configured Provider (Tesseract / Azure / Google / PDF) with hard watchdog timeout
    const config = this.getProviderConfig()
    const { signal: externalSignal } = options
    const controller = new AbortController()
    const onExternalAbort = () => controller.abort()

    if (externalSignal) {
      if (externalSignal.aborted) {
        return { ok: false, cancelled: true }
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }

    let timeoutId = null
    let timedOut = false
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        timedOut = true
        controller.abort()
        reject(new ScanError('slow', 'OCR timed out'))
      }, OCR_HARD_TIMEOUT_MS)
    })

    const cancelPromise = externalSignal
      ? new Promise((_, reject) => {
          externalSignal.addEventListener('abort', () => reject(new Error('USER_CANCELLED')), { once: true })
        })
      : null

    try {
      const workPromise = extractDocumentText(file, config, options.onProgress, controller.signal)
      const racers = cancelPromise ? [workPromise, timeoutPromise, cancelPromise] : [workPromise, timeoutPromise]
      const rawText = await Promise.race(racers)

      if (externalSignal?.aborted && !timedOut) {
        return { ok: false, cancelled: true }
      }

      const text = postProcessKhmerOcr((rawText || '').trim())

      if (!text) {
        return scanFailure('no_text')
      }

      // 3. Cache Result
      if (fingerprint) {
        setOcrCache(fingerprint, text, file.name)
      }

      const wordsCount = text.split(/\s+/).filter(Boolean).length
      return {
        ok: true,
        data: {
          text,
          cached: false,
          wordsCount,
          fingerprint
        }
      }
    } catch (err) {
      if (err?.message === 'USER_CANCELLED' || (externalSignal?.aborted && !timedOut)) {
        return { ok: false, cancelled: true }
      }
      const kind = classifyScanError(err)
      const errInfo = getScanError(kind, 'en')
      console.warn(`Scan failed (${kind}): ${errInfo.title}`, err?.message)
      return scanFailure(kind)
    } finally {
      clearTimeout(timeoutId)
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}

export const ocrService = new OcrService()
