import {
  DAYS_PER_WEEK,
  KCAL_PER_KG_BODY_WEIGHT,
  PROGRESS_BALANCE_TOLERANCE,
  PROGRESS_TARGET_TOLERANCE,
} from '@/constants/dashboard'
import type { UserGoal } from '@/types'
import type { MacroTotals } from '@/utils/macros'

/**
 * Where average intake points relative to maintenance calories.
 */
export type BalanceTrend = 'lose' | 'maintain' | 'gain'

/**
 * How one average macro compares with its daily target.
 */
export type MacroBalance = {
  key: 'protein' | 'fat' | 'carbs'
  diff: number
  status: 'under' | 'onTarget' | 'over'
}

/**
 * Summary of the period's average day against maintenance and the user's goal.
 */
export type ProgressBalance = {
  trend: BalanceTrend
  dailyDiff: number
  weeklyKg: number
  matchesGoal: boolean | null
  macros: MacroBalance[]
}

const MACRO_KEYS: MacroBalance['key'][] = ['protein', 'fat', 'carbs']

/**
 * Compares the average logged day with maintenance calories and macro targets.
 * Returns null when maintenance cannot be calculated from the profile.
 */
export function buildProgressBalance(input: {
  average: MacroTotals
  maintenance: number | null
  goal: UserGoal | null
  targets: Record<MacroBalance['key'], number | null>
}): ProgressBalance | null {
  if (!input.maintenance) {
    return null
  }

  const dailyDiff = Math.round(input.average.calories - input.maintenance)
  const tolerance = input.maintenance * PROGRESS_BALANCE_TOLERANCE
  const trend: BalanceTrend =
    dailyDiff < -tolerance ? 'lose' : dailyDiff > tolerance ? 'gain' : 'maintain'

  return {
    trend,
    dailyDiff,
    weeklyKg: Math.round((dailyDiff * DAYS_PER_WEEK * 10) / KCAL_PER_KG_BODY_WEIGHT) / 10,
    matchesGoal: input.goal ? input.goal === trend : null,
    macros: MACRO_KEYS.flatMap((key) => {
      const target = input.targets[key]

      if (!target) {
        return []
      }

      const diff = Math.round(input.average[key] - target)
      const limit = target * PROGRESS_TARGET_TOLERANCE
      const status: MacroBalance['status'] =
        diff < -limit ? 'under' : diff > limit ? 'over' : 'onTarget'

      return [{ key, diff, status }]
    }),
  }
}
