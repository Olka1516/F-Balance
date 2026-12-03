import type { SupabaseClient } from '@supabase/supabase-js'
import { isMealType } from '@/utils/mealForm'
import {
  DAILY_ENTRY_DEFAULT_SERVINGS,
  type MealType,
} from '@/constants/meals'
import {
  getSupabase,
  getSupabaseReadiness,
  isSupabaseConnected,
} from '@/services/supabase'
import {
  createSupabaseFailure,
  mapSupabaseErrorCode,
} from '@/services/supabase/errors'
import type {
  DailyEntry,
  DailyEntryWithMeal,
  ManualMealInput,
  MealWithIngredients,
} from '@/types'
import { toPerHundredGrams } from '@/utils/macros'
import {
  buildManualMealNutrition,
  mapMealWithIngredientsRow,
} from '@/utils/mealForm'

export type MealActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string }

const MEAL_SELECT = `
  id,
  user_id,
  name,
  meal_type,
  total_weight,
  calories,
  protein,
  fat,
  carbs,
  is_favorite,
  created_at,
  updated_at,
  meal_ingredients (
    id,
    meal_id,
    food_id,
    amount,
    foods (
      id,
      user_id,
      name,
      calories,
      protein,
      fat,
      carbs,
      source
    )
  )
`

function getLiveSupabase(): SupabaseClient {
  if (!isSupabaseConnected()) {
    throw new Error('unavailable')
  }

  return getSupabase() as SupabaseClient
}

/**
 * Loads all saved meals for a user, newest first.
 */
export async function fetchUserMeals(
  userId: string,
): Promise<MealActionResult<MealWithIngredients[]>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const { data, error } = await getLiveSupabase()
    .from('meals')
    .select(MEAL_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    return { ok: false, code: mapMealErrorCode(error) }
  }

  return {
    ok: true,
    data: (data ?? []).map((row) =>
      mapMealWithIngredientsRow(row as Parameters<typeof mapMealWithIngredientsRow>[0]),
    ),
  }
}

/**
 * Loads one meal with ingredients for editing.
 */
export async function fetchUserMeal(
  userId: string,
  mealId: string,
): Promise<MealActionResult<MealWithIngredients | null>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const { data, error } = await getLiveSupabase()
    .from('meals')
    .select(MEAL_SELECT)
    .eq('user_id', userId)
    .eq('id', mealId)
    .maybeSingle()

  if (error) {
    return { ok: false, code: mapMealErrorCode(error) }
  }

  if (!data) {
    return { ok: true, data: null }
  }

  return {
    ok: true,
    data: mapMealWithIngredientsRow(
      data as Parameters<typeof mapMealWithIngredientsRow>[0],
    ),
  }
}

/**
 * Creates a manual meal with a single food ingredient.
 */
export async function createManualMeal(
  userId: string,
  input: ManualMealInput,
): Promise<MealActionResult<MealWithIngredients>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const { perHundred, totals, source } = buildManualMealNutrition(input)
  const client = getLiveSupabase()

  const { data: food, error: foodError } = await client
    .from('foods')
    .insert({
      user_id: userId,
      name: input.name,
      calories: perHundred.calories,
      protein: perHundred.protein,
      fat: perHundred.fat,
      carbs: perHundred.carbs,
      source,
    })
    .select('id')
    .single()

  if (foodError || !food) {
    return { ok: false, code: mapMealErrorCode(foodError ?? { message: 'unknown' }) }
  }

  const { data: meal, error: mealError } = await client
    .from('meals')
    .insert({
      user_id: userId,
      name: input.name,
      meal_type: input.mealType,
      total_weight: input.amountGrams,
      calories: totals.calories,
      protein: totals.protein,
      fat: totals.fat,
      carbs: totals.carbs,
    })
    .select('id')
    .single()

  if (mealError || !meal) {
    await client.from('foods').delete().eq('id', food.id)
    return { ok: false, code: mapMealErrorCode(mealError ?? { message: 'unknown' }) }
  }

  const { error: ingredientError } = await client.from('meal_ingredients').insert({
    meal_id: meal.id,
    food_id: food.id,
    amount: input.amountGrams,
  })

  if (ingredientError) {
    await client.from('meals').delete().eq('id', meal.id)
    await client.from('foods').delete().eq('id', food.id)
    return { ok: false, code: mapMealErrorCode(ingredientError) }
  }

  return fetchRequiredMeal(userId, meal.id)
}

/**
 * Updates a manual single-ingredient meal and recalculates macros.
 */
export async function updateManualMeal(
  userId: string,
  mealId: string,
  input: ManualMealInput,
): Promise<MealActionResult<MealWithIngredients>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const existing = await fetchUserMeal(userId, mealId)

  if (!existing.ok) {
    return existing
  }

  if (!existing.data || existing.data.ingredients.length === 0) {
    return { ok: false, code: 'notFound' }
  }

  const ingredient = existing.data.ingredients[0]
  const { perHundred, totals, source } = buildManualMealNutrition(input)
  const client = getLiveSupabase()

  const { error: foodError } = await client
    .from('foods')
    .update({
      name: input.name,
      calories: perHundred.calories,
      protein: perHundred.protein,
      fat: perHundred.fat,
      carbs: perHundred.carbs,
      source,
    })
    .eq('id', ingredient.foodId)
    .eq('user_id', userId)

  if (foodError) {
    return { ok: false, code: mapMealErrorCode(foodError) }
  }

  const { error: mealError } = await client
    .from('meals')
    .update({
      name: input.name,
      meal_type: input.mealType,
      total_weight: input.amountGrams,
      calories: totals.calories,
      protein: totals.protein,
      fat: totals.fat,
      carbs: totals.carbs,
    })
    .eq('id', mealId)
    .eq('user_id', userId)

  if (mealError) {
    return { ok: false, code: mapMealErrorCode(mealError) }
  }

  const { error: ingredientError } = await client
    .from('meal_ingredients')
    .update({ amount: input.amountGrams })
    .eq('id', ingredient.id)

  if (ingredientError) {
    return { ok: false, code: mapMealErrorCode(ingredientError) }
  }

  return fetchRequiredMeal(userId, mealId)
}

/**
 * Deletes a saved meal owned by the user.
 */
export async function deleteUserMeal(
  userId: string,
  mealId: string,
): Promise<MealActionResult<null>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const { error } = await getLiveSupabase()
    .from('meals')
    .delete()
    .eq('id', mealId)
    .eq('user_id', userId)

  if (error) {
    return { ok: false, code: mapMealErrorCode(error) }
  }

  return { ok: true, data: null }
}

/**
 * Creates an independent copy of a meal so later edits of one never touch the other.
 */
function copyMeal(
  userId: string,
  source: MealWithIngredients,
): Promise<MealActionResult<MealWithIngredients>> {
  const amountGrams = source.ingredients[0]?.amount || source.totalWeight
  const perHundred = (value: number) => toPerHundredGrams(value, amountGrams)

  return createManualMeal(userId, {
    name: source.name,
    mealType: source.mealType,
    amountGrams,
    calories: perHundred(source.calories),
    protein: perHundred(source.protein),
    fat: perHundred(source.fat),
    carbs: perHundred(source.carbs),
  })
}

/**
 * Loads diary entries for one calendar day with meal nutrition.
 */
export async function fetchDailyEntriesForDate(
  userId: string,
  date: string,
): Promise<MealActionResult<DailyEntryWithMeal[]>> {
  return fetchDailyEntriesInRange(userId, date, date)
}

/**
 * Loads diary entries between two inclusive calendar dates.
 */
export async function fetchDailyEntriesInRange(
  userId: string,
  fromDate: string,
  toDate: string,
): Promise<MealActionResult<DailyEntryWithMeal[]>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  let query = getLiveSupabase()
    .from('daily_entries')
    .select(
      `
      id,
      user_id,
      meal_id,
      entry_date,
      amount,
      meal_type,
      created_at,
      meals (
        id,
        name,
        meal_type,
        calories,
        protein,
        fat,
        carbs,
        total_weight
      )
    `,
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (fromDate === toDate) {
    query = query.eq('entry_date', fromDate)
  } else {
    query = query.gte('entry_date', fromDate).lte('entry_date', toDate)
  }

  const { data, error } = await query

  if (error) {
    return { ok: false, code: mapMealErrorCode(error) }
  }

  return {
    ok: true,
    data: (data ?? [])
      .map((row) => mapDailyEntryWithMealRow(row))
      .filter((entry): entry is DailyEntryWithMeal => entry !== null),
  }
}

/**
 * Logs a meal into the diary for a given day (today by default).
 * With `copy`, the entry gets its own copy of the meal, so editing that day's
 * entry never changes other days that used the same saved meal.
 */
export async function addMealToToday(
  userId: string,
  mealId: string,
  options: {
    mealType?: MealType | null
    date?: string
    copy?: boolean
  } = {},
): Promise<MealActionResult<DailyEntry>> {
  const mealType = options.mealType ?? null
  const date = options.date ?? formatLocalDate(new Date())

  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const owned = await fetchUserMeal(userId, mealId)

  if (!owned.ok) {
    return owned
  }

  if (!owned.data) {
    return { ok: false, code: 'notFound' }
  }

  const copy: MealActionResult<MealWithIngredients> = options.copy
    ? await copyMeal(userId, { ...owned.data, mealType: mealType ?? owned.data.mealType })
    : { ok: true, data: owned.data }

  if (!copy.ok) {
    return copy
  }

  const { data, error } = await getLiveSupabase()
    .from('daily_entries')
    .insert({
      user_id: userId,
      meal_id: copy.data.id,
      entry_date: date,
      amount: DAILY_ENTRY_DEFAULT_SERVINGS,
      meal_type: mealType,
    })
    .select('id, user_id, meal_id, entry_date, amount, meal_type, created_at')
    .single()

  if (error || !data) {
    if (options.copy) {
      await deleteUserMeal(userId, copy.data.id)
    }

    return { ok: false, code: mapMealErrorCode(error ?? { message: 'unknown' }) }
  }

  return {
    ok: true,
    data: {
      id: data.id,
      userId: data.user_id,
      mealId: data.meal_id,
      date: data.entry_date,
      amount: Number(data.amount),
      mealType: isMealType(String(data.meal_type ?? '')) ? data.meal_type : null,
      createdAt: data.created_at,
    },
  }
}

/**
 * Removes one diary entry; the saved meal itself stays.
 */
export async function deleteDailyEntry(
  userId: string,
  entryId: string,
): Promise<MealActionResult<null>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const { error } = await getLiveSupabase()
    .from('daily_entries')
    .delete()
    .eq('id', entryId)
    .eq('user_id', userId)

  if (error) {
    return { ok: false, code: mapMealErrorCode(error) }
  }

  return { ok: true, data: null }
}

/**
 * Formats a Date as YYYY-MM-DD in the local timezone.
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function fetchRequiredMeal(
  userId: string,
  mealId: string,
): Promise<MealActionResult<MealWithIngredients>> {
  const result = await fetchUserMeal(userId, mealId)

  if (!result.ok) {
    return result
  }

  if (!result.data) {
    return { ok: false, code: 'notFound' }
  }

  return { ok: true, data: result.data }
}

function mapDailyEntryWithMealRow(row: {
  id: string
  user_id: string
  meal_id: string
  entry_date: string
  amount: number | string
  meal_type?: string | null
  created_at: string
  meals:
    | {
        id: string
        name: string
        meal_type: string
        calories: number | string
        protein: number | string
        fat: number | string
        carbs: number | string
        total_weight: number | string
      }
    | {
        id: string
        name: string
        meal_type: string
        calories: number | string
        protein: number | string
        fat: number | string
        carbs: number | string
        total_weight: number | string
      }[]
    | null
}): DailyEntryWithMeal | null {
  const mealRow = Array.isArray(row.meals) ? row.meals[0] : row.meals

  if (!mealRow) {
    return null
  }

  return {
    id: row.id,
    userId: row.user_id,
    mealId: row.meal_id,
    date: row.entry_date,
    amount: Number(row.amount),
    mealType: row.meal_type && isMealType(row.meal_type) ? row.meal_type : null,
    createdAt: row.created_at,
    meal: {
      id: mealRow.id,
      name: mealRow.name,
      mealType: mealRow.meal_type as MealType,
      calories: Number(mealRow.calories),
      protein: Number(mealRow.protein),
      fat: Number(mealRow.fat),
      carbs: Number(mealRow.carbs),
      totalWeight: Number(mealRow.total_weight),
    },
  }
}

function mapMealErrorCode(error: { message: string; code?: string }): string {
  const message = error.message.toLowerCase()

  if (error.code === '42P01' || message.includes('schema cache')) {
    return 'tableMissing'
  }

  if (error.code === '42501' || message.includes('row-level security')) {
    return 'permissionDenied'
  }

  return mapSupabaseErrorCode(error)
}

/**
 * Marks or unmarks a saved meal as favourite.
 */
export async function setMealFavorite(
  userId: string,
  mealId: string,
  isFavorite: boolean,
): Promise<MealActionResult<null>> {
  const readiness = getSupabaseReadiness()

  if (!readiness.ready) {
    return createSupabaseFailure(readiness.code)
  }

  const { error } = await getLiveSupabase()
    .from('meals')
    .update({ is_favorite: isFavorite })
    .eq('id', mealId)
    .eq('user_id', userId)

  if (error) {
    return { ok: false, code: mapMealErrorCode(error) }
  }

  return { ok: true, data: null }
}
