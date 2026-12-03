import { useRouter } from 'vue-router'
import type { MealType } from '@/constants/meals'
import { DASHBOARD_DATE_QUERY, ROUTE_NAMES } from '@/constants/routes'
import { formatLocalDateKey } from '@/utils/dashboard'

/**
 * Navigates to main auth-related app routes.
 */
export function useAppNavigation() {
  const router = useRouter()

  /**
   * Opens the registration screen.
   */
  function goToRegister(): void {
    router.push({ name: ROUTE_NAMES.register })
  }

  /**
   * Opens the login screen.
   */
  function goToLogin(): void {
    router.push({ name: ROUTE_NAMES.login })
  }

  /**
   * Opens the password-reset screen.
   */
  function goToResetPassword(): void {
    router.push({ name: ROUTE_NAMES.resetPassword })
  }

  /**
   * Opens the landing page.
   */
  function goToLanding(): void {
    router.push({ name: ROUTE_NAMES.landing })
  }

  /**
   * Builds the day query, left out for today so links stay clean.
   */
  function dateQuery(date?: string): Record<string, string> {
    return date && date !== formatLocalDateKey(new Date())
      ? { [DASHBOARD_DATE_QUERY]: date }
      : {}
  }

  /**
   * Opens the dashboard, optionally on a specific day.
   */
  function goToDashboard(date?: string): void {
    router.push({ name: ROUTE_NAMES.dashboard, query: dateQuery(date) })
  }

  /**
   * Opens the add-food screen, optionally editing a meal, targeting a meal slot or a day.
   */
  function goToAddMeal(mealId?: string, mealType?: MealType, date?: string): void {
    router.push({
      name: ROUTE_NAMES.addMeal,
      query: {
        ...(mealId ? { mealId } : {}),
        ...(mealType ? { mealType } : {}),
        ...dateQuery(date),
      },
    })
  }

  /**
   * Opens the saved meals list.
   */
  function goToMyMeals(): void {
    router.push({ name: ROUTE_NAMES.myMeals })
  }

  /**
   * Opens the profile screen.
   */
  function goToProfile(): void {
    router.push({ name: ROUTE_NAMES.profile })
  }

  return {
    goToRegister,
    goToLogin,
    goToResetPassword,
    goToLanding,
    goToDashboard,
    goToAddMeal,
    goToMyMeals,
    goToProfile,
  }
}
