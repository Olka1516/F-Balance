import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import {
  DAILY_ENTRIES_QUERY_KEY,
  MEALS_QUERY_KEY,
  type MealType,
} from '@/constants/meals'
import {
  addMealToToday,
  createManualMeal,
  deleteDailyEntry,
  deleteUserMeal,
  fetchDailyEntriesForDate,
  fetchDailyEntriesInRange,
  fetchUserMeal,
  fetchUserMeals,
  formatLocalDate,
  setMealFavorite,
  updateManualMeal,
} from '@/services/meals'
import type {
  DailyEntryWithMeal,
  ManualMealInput,
  MealWithIngredients,
} from '@/types'
import { listRecentLocalDates } from '@/utils/dashboard'

/**
 * Loads and caches the current user's saved meals.
 */
export function useMealsQuery(userId: MaybeRefOrGetter<string | undefined>) {
  return useQuery({
    queryKey: computed(() => [...MEALS_QUERY_KEY, toValue(userId) ?? 'anonymous']),
    enabled: computed(() => Boolean(toValue(userId))),
    queryFn: async (): Promise<MealWithIngredients[]> => {
      const id = toValue(userId)

      if (!id) {
        return []
      }

      const result = await fetchUserMeals(id)

      if (!result.ok) {
        throw new Error(result.code)
      }

      return result.data
    },
  })
}

/**
 * Loads one meal for the add/edit form.
 */
export function useMealQuery(
  userId: MaybeRefOrGetter<string | undefined>,
  mealId: MaybeRefOrGetter<string | undefined>,
) {
  return useQuery({
    queryKey: computed(() => [
      ...MEALS_QUERY_KEY,
      toValue(userId) ?? 'anonymous',
      toValue(mealId) ?? 'new',
    ]),
    enabled: computed(() => Boolean(toValue(userId) && toValue(mealId))),
    queryFn: async (): Promise<MealWithIngredients | null> => {
      const id = toValue(userId)
      const meal = toValue(mealId)

      if (!id || !meal) {
        return null
      }

      const result = await fetchUserMeal(id, meal)

      if (!result.ok) {
        throw new Error(result.code)
      }

      return result.data
    },
  })
}

/**
 * Creates or updates a manual meal and refreshes related caches.
 */
export function useSaveManualMealMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: {
      userId: string
      mealId?: string
      input: ManualMealInput
      logToToday?: boolean
      date?: string
    }): Promise<MealWithIngredients> => {
      const result = payload.mealId
        ? await updateManualMeal(payload.userId, payload.mealId, payload.input)
        : await createManualMeal(payload.userId, payload.input)

      if (!result.ok) {
        throw new Error(result.code)
      }

      if (!payload.mealId && payload.logToToday) {
        await addMealToToday(payload.userId, result.data.id, {
          mealType: payload.input.mealType,
          date: payload.date,
        })
      }

      return result.data
    },
    onSuccess: (_meal, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...MEALS_QUERY_KEY, variables.userId],
      })

      void queryClient.invalidateQueries({
        queryKey: [...DAILY_ENTRIES_QUERY_KEY, variables.userId],
      })
    },
  })
}

/**
 * Deletes a meal and refreshes the list.
 */
export function useDeleteMealMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { userId: string; mealId: string }) => {
      const result = await deleteUserMeal(payload.userId, payload.mealId)

      if (!result.ok) {
        throw new Error(result.code)
      }
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...MEALS_QUERY_KEY, variables.userId],
      })
    },
  })
}

/**
 * Loads diary entries for one local calendar day.
 */
export function useDailyEntriesForDateQuery(
  userId: MaybeRefOrGetter<string | undefined>,
  date: MaybeRefOrGetter<string>,
) {
  return useQuery({
    queryKey: computed(() => [
      ...DAILY_ENTRIES_QUERY_KEY,
      toValue(userId) ?? 'anonymous',
      toValue(date),
    ]),
    enabled: computed(() => Boolean(toValue(userId) && toValue(date))),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<DailyEntryWithMeal[]> => {
      const id = toValue(userId)
      const day = toValue(date)

      if (!id || !day) {
        return []
      }

      const result = await fetchDailyEntriesForDate(id, day)

      if (!result.ok) {
        throw new Error(result.code)
      }

      return result.data
    },
  })
}

/**
 * Loads today's diary entries for the dashboard.
 */
export function useTodayDailyEntriesQuery(
  userId: MaybeRefOrGetter<string | undefined>,
) {
  return useDailyEntriesForDateQuery(userId, formatLocalDate(new Date()))
}

/**
 * Adds a meal to today's diary and refreshes daily entries.
 */
export function useAddMealToTodayMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: {
      userId: string
      mealId: string
      mealType?: MealType | null
      date?: string
    }) => {
      const result = await addMealToToday(payload.userId, payload.mealId, {
        mealType: payload.mealType ?? null,
        date: payload.date,
        copy: true,
      })

      if (!result.ok) {
        throw new Error(result.code)
      }

      return result.data
    },
    onSuccess: (_entry, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...DAILY_ENTRIES_QUERY_KEY, variables.userId],
      })
      void queryClient.invalidateQueries({
        queryKey: [...MEALS_QUERY_KEY, variables.userId],
      })
    },
  })
}

/**
 * Removes a diary entry and refreshes every cached day of that user.
 */
export function useDeleteDailyEntryMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { userId: string; entryId: string }) => {
      const result = await deleteDailyEntry(payload.userId, payload.entryId)

      if (!result.ok) {
        throw new Error(result.code)
      }
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...DAILY_ENTRIES_QUERY_KEY, variables.userId],
      })
    },
  })
}

/**
 * Loads diary entries for an inclusive list of local calendar dates (first to last).
 */
export function useDailyEntriesRangeQuery(
  userId: MaybeRefOrGetter<string | undefined>,
  dates: MaybeRefOrGetter<readonly string[]>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const fromDate = computed(() => toValue(dates)[0] ?? '')
  const toDate = computed(() => {
    const list = toValue(dates)
    return list[list.length - 1] ?? ''
  })

  return useQuery({
    queryKey: computed(() => [
      ...DAILY_ENTRIES_QUERY_KEY,
      toValue(userId) ?? 'anonymous',
      'range',
      fromDate.value,
      toDate.value,
    ]),
    enabled: computed(
      () => Boolean(toValue(userId) && fromDate.value && toValue(enabled)),
    ),
    queryFn: async (): Promise<DailyEntryWithMeal[]> => {
      const id = toValue(userId)

      if (!id || !fromDate.value || !toDate.value) {
        return []
      }

      const result = await fetchDailyEntriesInRange(id, fromDate.value, toDate.value)

      if (!result.ok) {
        throw new Error(result.code)
      }

      return result.data
    },
  })
}

/**
 * Loads diary entries for the last N local calendar days.
 */
export function useWeekDailyEntriesQuery(
  userId: MaybeRefOrGetter<string | undefined>,
  dayCount: MaybeRefOrGetter<number>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  return useDailyEntriesRangeQuery(
    userId,
    computed(() => listRecentLocalDates(toValue(dayCount))),
    enabled,
  )
}

/**
 * Toggles a meal's favourite flag with an optimistic cache update.
 */
export function useToggleMealFavoriteMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { userId: string; mealId: string; isFavorite: boolean }) => {
      const result = await setMealFavorite(payload.userId, payload.mealId, payload.isFavorite)

      if (!result.ok) {
        throw new Error(result.code)
      }
    },
    onMutate: (variables) => {
      queryClient.setQueryData<MealWithIngredients[]>(
        [...MEALS_QUERY_KEY, variables.userId],
        (meals) =>
          meals?.map((meal) =>
            meal.id === variables.mealId ? { ...meal, isFavorite: variables.isFavorite } : meal,
          ),
      )
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...MEALS_QUERY_KEY, variables.userId],
      })
    },
  })
}
