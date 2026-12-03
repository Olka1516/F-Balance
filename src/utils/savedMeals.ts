import {
  MEAL_TIME_DEFAULT,
  MEAL_TIME_WINDOWS,
  type MealType,
  type SavedMealFilter,
  type SavedMealSort,
} from '@/constants/meals'
import type { DailyEntryWithMeal, MealWithIngredients } from '@/types'

/**
 * Default meal slot for a local clock hour.
 */
export function resolveMealTypeFromHour(hour: number): MealType {
  const window = MEAL_TIME_WINDOWS.find(
    (entry) => hour >= entry.startHour && hour < entry.endHour,
  )

  return window?.mealType ?? MEAL_TIME_DEFAULT
}

/**
 * Key that treats meals with the same name (any case, extra spaces) as one saved meal.
 */
export function mealNameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

/**
 * One meal per name: each "+" logs its own copy, so Saved shows only one card for them.
 * Prefers a favourite copy, then the oldest one (the original, before any per-day edits).
 */
export function uniqueMealsByName(meals: readonly MealWithIngredients[]): MealWithIngredients[] {
  const byName = new Map<string, MealWithIngredients>()

  for (const meal of meals) {
    const key = mealNameKey(meal.name)
    const current = byName.get(key)
    const better =
      !current ||
      (meal.isFavorite && !current.isFavorite) ||
      (meal.isFavorite === current.isFavorite && meal.createdAt < current.createdAt)

    if (better) {
      byName.set(key, meal)
    }
  }

  return [...byName.values()]
}

/**
 * Saved meals ordered by when a meal with that name was last logged (most recent first).
 */
export function buildRecentMeals(
  meals: MealWithIngredients[],
  entries: DailyEntryWithMeal[],
): MealWithIngredients[] {
  const byName = new Map(meals.map((meal) => [mealNameKey(meal.name), meal]))
  const seen = new Set<string>()
  const recent: MealWithIngredients[] = []

  for (const entry of [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const key = mealNameKey(entry.meal.name)
    const meal = byName.get(key)

    if (meal && !seen.has(key)) {
      seen.add(key)
      recent.push(meal)
    }
  }

  return recent
}

/**
 * Picks saved meals that fit the remaining calories for the "What to eat next" card.
 * Prefers the current meal slot and favourites, skips meals already eaten today,
 * and rotates by day so the ideas are not identical every day.
 */
export function suggestNextMeals(input: {
  meals: MealWithIngredients[]
  todayMealNames: ReadonlySet<string>
  remainingCalories: number | null
  mealType: MealType
  dayKey: string
  count: number
  headroom: number
}): MealWithIngredients[] {
  const limit = input.remainingCalories == null ? Infinity : input.remainingCalories * input.headroom

  if (limit <= 0) {
    return []
  }

  const daySeed = [...input.dayKey].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  const score = (meal: MealWithIngredients) =>
    (meal.mealType === input.mealType ? 4 : 0) +
    (meal.isFavorite ? 2 : 0) +
    (((daySeed + meal.id.charCodeAt(0) + meal.id.charCodeAt(meal.id.length - 1)) % 7) / 7)

  return uniqueMealsByName(input.meals)
    .filter(
      (meal) =>
        !input.todayMealNames.has(mealNameKey(meal.name)) && meal.calories > 0 && meal.calories <= limit,
    )
    .sort((a, b) => score(b) - score(a))
    .slice(0, input.count)
}

/**
 * Filters saved meals by favourites and a case-insensitive name query,
 * then orders them for the My meals list.
 */
export function arrangeSavedMeals(input: {
  meals: MealWithIngredients[]
  recent: MealWithIngredients[]
  query: string
  filter: SavedMealFilter
  sort: SavedMealSort
}): MealWithIngredients[] {
  const needle = input.query.trim().toLocaleLowerCase()
  const matches = input.meals.filter(
    (meal) =>
      (input.filter === 'all' || meal.isFavorite) &&
      (!needle || meal.name.toLocaleLowerCase().includes(needle)),
  )

  if (input.sort === 'calories') {
    return [...matches].sort((a, b) => a.calories - b.calories)
  }

  const byNewest = [...matches].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  if (input.sort === 'newest') {
    return byNewest
  }

  const rank = new Map(input.recent.map((meal, index) => [meal.id, index]))

  return byNewest.sort(
    (a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  )
}
