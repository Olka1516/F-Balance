<template>
  <section class="progress-balance" :aria-label="t('dashboard.progressPage.balance.title')">
    <p class="progress-balance__label">{{ t('dashboard.progressPage.balance.title') }}</p>

    <p class="progress-balance__trend" :class="`progress-balance__trend--${balance.trend}`">
      {{ t(`dashboard.progressPage.balance.trend.${balance.trend}`) }}
    </p>

    <p class="progress-balance__meta">
      {{
        balance.trend === 'maintain'
          ? t('dashboard.progressPage.balance.nearMaintenance')
          : t('dashboard.progressPage.balance.diff', {
              value: signed(balance.dailyDiff),
              kg: signed(balance.weeklyKg),
            })
      }}
    </p>

    <p
      v-if="balance.matchesGoal !== null && goal"
      class="progress-balance__goal"
      :class="{ 'progress-balance__goal--off': !balance.matchesGoal }"
    >
      {{
        t(
          balance.matchesGoal
            ? 'dashboard.progressPage.balance.goalMatch'
            : 'dashboard.progressPage.balance.goalMismatch',
          { goal: t(`dashboard.progressPage.balance.goal.${goal}`) },
        )
      }}
    </p>

    <ul v-if="balance.macros.length" class="progress-balance__macros">
      <li
        v-for="macro in balance.macros"
        :key="macro.key"
        class="progress-balance__macro"
        :class="`progress-balance__macro--${macro.status}`"
      >
        <span class="progress-balance__macro-name">{{ t(`dashboard.macros.${macro.key}`) }}</span>
        <span class="progress-balance__macro-value">
          {{
            macro.status === 'onTarget'
              ? t('dashboard.progressPage.balance.macroOk')
              : t('dashboard.progressPage.balance.macroDiff', { value: signed(macro.diff) })
          }}
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { UserGoal } from '@/types'
import type { ProgressBalance } from '@/utils/progressBalance'
import '@/styles/components/progress-balance.css'

defineProps<{
  balance: ProgressBalance
  goal: UserGoal | null
}>()

const { t } = useI18n()

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value)
}
</script>
