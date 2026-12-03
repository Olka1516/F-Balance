/**
 * Meal slots used when logging food throughout the day.
 */
export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const

/**
 * Meal slot identifier for saved meals and daily entries.
 */
export type MealType = (typeof MEAL_TYPES)[number]

/**
 * Default meal slot for new manual entries.
 */
export const MEAL_TYPE_DEFAULT: MealType = 'lunch'

/**
 * Manual food source for MVP entries.
 */
export const FOOD_SOURCE_MANUAL = 'manual' as const

/**
 * Food source when nutrition came from Open Food Facts.
 */
export const FOOD_SOURCE_OPEN_FOOD_FACTS = 'open_food_facts' as const

/**
 * Food source when calories came from AI estimate.
 */
export const FOOD_SOURCE_AI = 'ai' as const

/**
 * Default portion grams when applying a searched product (per 100 g data).
 */
export const FOOD_SEARCH_DEFAULT_AMOUNT_G = 100

/**
 * Add Food entry modes: in-app camera, text or voice description, product search, saved meals, or manual macros.
 */
export const ADD_MEAL_ENTRY_TABS = ['photo', 'text', 'search', 'saved', 'manual'] as const

/**
 * Add Food entry tab identifier.
 */
export type AddMealEntryTab = (typeof ADD_MEAL_ENTRY_TABS)[number]

/**
 * Default Add Food tab for new meals.
 */
export const ADD_MEAL_ENTRY_TAB_DEFAULT: AddMealEntryTab = 'photo'

/**
 * Minimum grams for a meal amount.
 */
export const MEAL_AMOUNT_MIN_G = 1

/**
 * Maximum grams for a meal amount.
 */
export const MEAL_AMOUNT_MAX_G = 5000

/**
 * Minimum calories for a manual entry.
 */
export const MEAL_CALORIES_MIN = 0

/**
 * Maximum calories for a manual entry.
 */
export const MEAL_CALORIES_MAX = 10000

/**
 * Minimum macro grams for a manual entry.
 */
export const MEAL_MACRO_MIN = 0

/**
 * Maximum macro grams for a manual entry.
 */
export const MEAL_MACRO_MAX = 1000

/**
 * Minimum meal name length.
 */
export const MEAL_NAME_MIN_LENGTH = 1

/**
 * Maximum meal name length.
 */
export const MEAL_NAME_MAX_LENGTH = 120

/**
 * Default servings when logging a meal to today.
 */
export const DAILY_ENTRY_DEFAULT_SERVINGS = 1

/**
 * TanStack Query key root for saved meals.
 */
export const MEALS_QUERY_KEY = ['meals'] as const

/**
 * TanStack Query key root for daily entries.
 */
export const DAILY_ENTRIES_QUERY_KEY = ['daily-entries'] as const

/**
 * Filters on the Saved meals list.
 */
export const SAVED_MEAL_FILTERS = ['all', 'favorites'] as const

/**
 * Saved meals list filter.
 */
export type SavedMealFilter = (typeof SAVED_MEAL_FILTERS)[number]

/**
 * Sort orders on the Saved meals list: recently logged first, recently edited first, or lightest first.
 */
export const SAVED_MEAL_SORTS = ['recent', 'newest', 'calories'] as const

/**
 * Saved meals list sort order.
 */
export type SavedMealSort = (typeof SAVED_MEAL_SORTS)[number]

/**
 * Saved meals open sorted by creation date, newest first.
 */
export const SAVED_MEAL_SORT_DEFAULT: SavedMealSort = 'newest'

/**
 * How long a deleted meal can still be restored with "Undo" before it is removed.
 */
export const SAVED_MEAL_UNDO_MS = 5_000

/**
 * How long the "added" tick stays on a meal card.
 */
export const SAVED_MEAL_ADDED_FLASH_MS = 2_000

/**
 * How many days of diary history feed the Recent tab.
 */
export const SAVED_RECENT_DAYS = 30

/**
 * Maximum ideas shown on the "What to eat next" card.
 */
export const NEXT_MEAL_SUGGESTION_COUNT = 3

/**
 * A saved meal fits when its calories are at most remaining × this factor.
 */
export const NEXT_MEAL_REMAINING_HEADROOM = 1.1

/**
 * Local hour ranges that map clock time to a default meal slot.
 */
export const MEAL_TIME_WINDOWS = [
  { startHour: 4, endHour: 11, mealType: 'breakfast' },
  { startHour: 11, endHour: 17, mealType: 'lunch' },
] as const satisfies readonly { startHour: number; endHour: number; mealType: MealType }[]

/**
 * Meal slot used outside the time windows (evening and night).
 */
export const MEAL_TIME_DEFAULT: MealType = 'dinner'
