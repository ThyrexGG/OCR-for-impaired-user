<script setup>
import { ref, computed, inject } from 'vue'
import { X, Check, ArrowLeft } from 'lucide-vue-next'
import { t, currentLang } from '../services/i18n'
import songkhemLogoUrl from '../assets/songkhem_logo.png'
import './SubscriptionModal.css'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'redeem-clicked'])

const triggerHaptic = inject('triggerHaptic', () => {})
const speakAccessibility = inject('speakAccessibility', () => {})

const selectedPlanId = ref('standard')

const plans = [
  {
    id: 'starter',
    name: 'Starter',
    price: '$19',
    seats: 10,
    seatsLabel: '10 Accounts',
    seatsLabelKm: '១០ គណនី',
    audience: 'Small school & organization',
    audienceKm: 'សាលារៀន និងអង្គការខ្នាតតូច',
    isPopular: false
  },
  {
    id: 'standard',
    name: 'Standard',
    price: '$49',
    seats: 30,
    seatsLabel: '30 Accounts',
    seatsLabelKm: '៣០ គណនី',
    audience: 'Growing school',
    audienceKm: 'សាលារៀនដែលកំពុងរីកចម្រើន',
    isPopular: true
  },
  {
    id: 'professional',
    name: 'Professional',
    price: '$99',
    seats: 100,
    seatsLabel: '100 Accounts',
    seatsLabelKm: '១០០ គណនី',
    audience: 'Large schools & Organizations',
    audienceKm: 'សាលារៀន និងស្ថាប័នធំៗ',
    isPopular: false
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    priceKm: 'តម្លៃពិសេស',
    seats: '101+',
    seatsLabel: '101+ Accounts',
    seatsLabelKm: '១០១+ គណនី',
    audience: 'Contact for quotation',
    audienceKm: 'ទាក់ទងមកដើម្បីទទួលសម្រង់តម្លៃ',
    isPopular: false
  }
]

const selectedPlan = computed(() => {
  return plans.find(p => p.id === selectedPlanId.value) || plans[1]
})

const selectPlan = (id) => {
  selectedPlanId.value = id
  triggerHaptic(25)
  const current = plans.find(p => p.id === id)
  if (current) {
    const text = currentLang.value === 'km' 
      ? `បានជ្រើសរើស ${current.name} តម្លៃ ${current.priceKm || current.price}` 
      : `Selected ${current.name} at ${current.price}`
    speakAccessibility(text)
  }
}

const handleCta = () => {
  triggerHaptic(40)
  const current = selectedPlan.value
  const msg = currentLang.value === 'km'
    ? `សូមទាក់ទងមកកាន់ songKHEM សម្រាប់គម្រោង ${current?.name}`
    : `Please contact songKHEM to activate ${current?.name}`
  speakAccessibility(msg)
  alert(msg)
}

const handleClose = () => {
  emit('close')
}

const handleGoRedeem = () => {
  emit('close')
  emit('redeem-clicked')
}
</script>

<template>
  <Teleport to="body">
    <Transition name="sub-modal">
      <div v-if="isOpen" class="subscription-page-backdrop" role="dialog" aria-modal="true" aria-labelledby="sub-title">
        <div class="subscription-page-container khmer-font">
          <!-- FLOATING CORNER ACTIONS (No Top Nav Bar) -->
          <div class="sub-floating-nav">
            <button 
              type="button" 
              class="sub-icon-btn" 
              @click="handleClose"
              :aria-label="currentLang === 'km' ? 'ត្រឡប់ក្រោយ' : 'Go back'"
            >
              <ArrowLeft :size="20" />
            </button>

            <button 
              type="button" 
              class="sub-icon-btn" 
              @click="handleClose"
              :aria-label="t('closeSettings')"
            >
              <X :size="22" />
            </button>
          </div>

          <!-- MAIN SCROLLABLE CONTENT -->
          <div class="subscription-scroll-body">
            <!-- BRAND LOGO IN BODY -->
            <div class="sub-body-brand">
              <img :src="songkhemLogoUrl" alt="SongKhem" class="sub-body-logo" />
            </div>

            <div class="subscription-hero-header">
              <h2 id="sub-title" class="sub-hero-title">{{ t('netflixHeading') }}</h2>
              <p class="sub-hero-desc">{{ t('netflixSubheading') }}</p>
            </div>

            <!-- PLAN SELECTOR TILES -->
            <div class="plan-tiles-carousel" role="radiogroup" aria-label="Plans">
              <button
                v-for="plan in plans"
                :key="plan.id"
                type="button"
                class="plan-tile"
                :class="{ 'tile-active': selectedPlanId === plan.id, 'tile-popular': plan.isPopular }"
                role="radio"
                :aria-checked="selectedPlanId === plan.id"
                @click="selectPlan(plan.id)"
              >
                <!-- Recommend Badge -->
                <div v-if="plan.isPopular" class="popular-ribbon">
                  {{ t('planRecommendBadge') }}
                </div>

                <div class="tile-name">{{ plan.name }}</div>
                <div class="tile-price">{{ currentLang === 'km' && plan.priceKm ? plan.priceKm : `${plan.price}/mo` }}</div>
                <div class="tile-seats">{{ currentLang === 'km' ? plan.seatsLabelKm : plan.seatsLabel }}</div>
              </button>
            </div>

            <!-- SELECTED PLAN DETAILS (Cross-fade swap on selection) -->
            <Transition name="plan-swap" mode="out-in">
              <div :key="selectedPlanId" class="selected-plan-summary-card">
                <div class="summary-card-header">
                  <div class="summary-plan-badge">
                    <span class="summary-plan-name">{{ selectedPlan.name }}</span>
                    <span class="summary-plan-target">{{ currentLang === 'km' ? selectedPlan.audienceKm : selectedPlan.audience }}</span>
                  </div>
                  <div class="summary-plan-price">
                    {{ currentLang === 'km' && selectedPlan.priceKm ? selectedPlan.priceKm : `${selectedPlan.price}/mo` }}
                  </div>
                </div>

                <div class="summary-features-list">
                  <div class="summary-feature-item">
                    <div class="feature-check-circle">
                      <Check :size="13" />
                    </div>
                    <span class="feature-text">{{ currentLang === 'km' ? `${selectedPlan.seatsLabelKm} (សម្រាប់សិស្ស និងគ្រូ)` : `${selectedPlan.seatsLabel} (for students & teachers)` }}</span>
                  </div>
                  <div class="summary-feature-item">
                    <div class="feature-check-circle">
                      <Check :size="13" />
                    </div>
                    <span class="feature-text">{{ currentLang === 'km' ? 'ស្កេន និងផ្ទុកឯកសារដោយគ្មានដែនកំណត់' : 'High usage limits for text scanning & imports' }}</span>
                  </div>
                  <div class="summary-feature-item">
                    <div class="feature-check-circle">
                      <Check :size="13" />
                    </div>
                    <span class="feature-text">{{ currentLang === 'km' ? 'សំឡេងអានខ្មែរ Neural ច្បាស់កម្រិតខ្ពស់' : 'High quality Khmer neural speech (TTS)' }}</span>
                  </div>
                  <div class="summary-feature-item">
                    <div class="feature-check-circle">
                      <Check :size="13" />
                    </div>
                    <span class="feature-text">{{ currentLang === 'km' ? 'សង្ខេបឯកសារ និងពន្យល់វាក្យសព្ទដោយ AI' : 'AI document summaries & Khmer word explanations' }}</span>
                  </div>
                  <div class="summary-feature-item">
                    <div class="feature-check-circle">
                      <Check :size="13" />
                    </div>
                    <span class="feature-text">{{ currentLang === 'km' ? 'ប្រើប្រាស់លើទូរស័ព្ទ កុំព្យូទ័រ និង Tablet' : 'Access on phone, tablet, and computer' }}</span>
                  </div>
                </div>
              </div>
            </Transition>

            <!-- ACTION FOOTER -->
            <div class="subscription-footer-action">
              <button type="button" class="btn-sub-primary" @click="handleCta">
                {{ selectedPlanId === 'enterprise' ? t('planContactBtn') : `${t('planSelectBtn')} (${selectedPlan.name})` }}
              </button>

              <p class="sub-redeem-hint">
                <span>{{ currentLang === 'km' ? 'មានកូដពីសាលារៀនរបស់អ្នករួចហើយ?' : 'Already have a school access code?' }}</span>
                <button type="button" class="btn-inline-redeem" @click="handleGoRedeem">
                  {{ currentLang === 'km' ? 'ភ្ជាប់កូដទីនេះ' : 'Redeem code here' }}
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
