<script setup>
import { ref, onMounted, inject } from 'vue'
import { 
  Building2, Users, Crown, ChevronRight, 
  ShieldCheck, Check, AlertCircle, Unlink
} from 'lucide-vue-next'
import { t, currentLang } from '../services/i18n'
import SubscriptionModal from './SubscriptionModal.vue'
import './AccountSettingsPane.css'

const emit = defineEmits(['close'])

const triggerHaptic = inject('triggerHaptic', () => {})
const speakAccessibility = inject('speakAccessibility', () => {})

const LICENSE_STORAGE_KEY = 'songkhem_school_license'

const activeLicense = ref(null)
const isSubscriptionModalOpen = ref(false)
const schoolCodeInput = ref('')
const redeemMessage = ref(null)
const redeemStatus = ref(null) // 'success' | 'error'

onMounted(() => {
  try {
    const saved = localStorage.getItem(LICENSE_STORAGE_KEY)
    if (saved) {
      activeLicense.value = JSON.parse(saved)
    }
  } catch (_) {}
})

const openPlansModal = () => {
  triggerHaptic(20)
  isSubscriptionModalOpen.value = true
  speakAccessibility(t('accountSubscriptionRow'))
}

const handleRedeem = () => {
  const code = schoolCodeInput.value.trim().toUpperCase()
  if (!code) return

  triggerHaptic(30)
  
  if (code.includes('ERR') || code.length < 4) {
    redeemStatus.value = 'error'
    redeemMessage.value = t('accountRedeemError')
    speakAccessibility(t('accountRedeemError'))
    return
  }

  const seats = code.includes('100') ? 100 : code.includes('10') ? 10 : 30
  const tierName = seats === 100 ? 'Professional' : seats === 10 ? 'Starter' : 'Standard'
  const licenseData = {
    code,
    institution: currentLang.value === 'km' ? 'វិទ្យាល័យគំរូ (Demo School)' : 'Demonstration High School',
    tier: tierName,
    seatsTotal: seats,
    seatNumber: Math.floor(Math.random() * (seats - 2)) + 2,
    activatedAt: new Date().toLocaleDateString()
  }

  activeLicense.value = licenseData
  localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(licenseData))
  
  redeemStatus.value = 'success'
  redeemMessage.value = t('accountRedeemSuccess')
  schoolCodeInput.value = ''
  speakAccessibility(t('accountRedeemSuccess'))
}

const handleRemoveLicense = () => {
  triggerHaptic(30)
  activeLicense.value = null
  redeemMessage.value = null
  redeemStatus.value = null
  localStorage.removeItem(LICENSE_STORAGE_KEY)
  const msg = currentLang.value === 'km' ? 'បានផ្តាច់គណនីសាលារៀន' : 'Unlinked school plan'
  speakAccessibility(msg)
}
</script>

<template>
  <div class="account-clean-pane khmer-font">
    <!-- 1. ACCOUNT PROFILE CARD WITH INTEGRATED REDEEM FIELD -->
    <div class="account-profile-card glass-card">
      <div class="profile-header-row">
        <div class="profile-avatar-circle" :class="{ 'avatar-school': !!activeLicense }">
          <Building2 v-if="activeLicense" :size="24" />
          <Users v-else :size="24" />
        </div>
        <div class="profile-text-meta">
          <div class="profile-name">
            {{ activeLicense ? activeLicense.institution : (currentLang === 'km' ? 'គណនីសិស្សទូទៅ' : 'Standard Student Account') }}
          </div>
          <div class="profile-plan-badge" :class="{ 'badge-school-active': !!activeLicense }">
            <ShieldCheck v-if="activeLicense" :size="13" />
            <span>{{ activeLicense ? `${activeLicense.tier} (${t('accountSchoolLicense')})` : t('accountFreeTier') }}</span>
          </div>
        </div>
      </div>

      <!-- Integrated Inline Redeem Input -->
      <div v-if="!activeLicense" class="account-integrated-redeem">
        <label for="school-code-input-field" class="redeem-hint-label">
          {{ currentLang === 'km' ? 'មានលេខកូដសាលារៀនរួចហើយមែនទេ?' : 'Already have a school access code?' }}
        </label>
        <div class="redeem-input-bar">
          <input
            id="school-code-input-field"
            v-model="schoolCodeInput"
            type="text"
            class="school-code-input"
            :placeholder="currentLang === 'km' ? 'បញ្ចូលលេខកូដសាលា...' : 'Enter school access code...'"
            @keydown.enter.prevent="handleRedeem"
          />
          <button type="button" class="btn-redeem-submit" @click="handleRedeem">
            {{ currentLang === 'km' ? 'ភ្ជាប់កូដ' : 'Redeem' }}
          </button>
        </div>

        <div v-if="redeemMessage" class="redeem-feedback" :class="`feedback-${redeemStatus}`">
          <Check v-if="redeemStatus === 'success'" :size="14" />
          <AlertCircle v-else :size="14" />
          <span>{{ redeemMessage }}</span>
        </div>
      </div>

      <!-- Active School License State -->
      <div v-else class="account-active-license-state">
        <div class="license-seat-pill">
          <span class="active-pulse-dot"></span>
          <span>
            {{ currentLang === 'km' 
              ? `កៅអីសិស្ស៖ ${activeLicense.seatNumber} / ${activeLicense.seatsTotal}` 
              : `Active Seat: ${activeLicense.seatNumber} of ${activeLicense.seatsTotal}` }}
          </span>
        </div>
        <button type="button" class="btn-unlink-action" @click="handleRemoveLicense">
          <Unlink :size="13" />
          <span>{{ currentLang === 'km' ? 'ផ្តាច់' : 'Unlink' }}</span>
        </button>
      </div>
    </div>

    <!-- 2. SUBSCRIPTION PLANS BUTTON (Clean borderless, no background, circle icon, no subtext) -->
    <div class="subscription-btn-wrapper">
      <button 
        type="button" 
        class="subscription-plan-btn" 
        @click="openPlansModal"
        :aria-label="t('accountSubscriptionRow')"
      >
        <div class="plan-btn-icon-circle">
          <Crown :size="20" class="plan-crown-icon" />
        </div>
        <div class="plan-btn-content">
          <div class="plan-btn-title">{{ t('accountSubscriptionRow') }}</div>
        </div>
        <ChevronRight :size="20" class="plan-btn-arrow" />
      </button>
    </div>

    <!-- 3. DEDICATED FULL-SCREEN SUBSCRIPTION PLANS MODAL -->
    <SubscriptionModal 
      :is-open="isSubscriptionModalOpen" 
      @close="isSubscriptionModalOpen = false"
      @redeem-clicked="isSubscriptionModalOpen = false"
    />
  </div>
</template>
