/** The fields supplied by TheMealDB's single-ingredient filter endpoint. */
export interface MealDbMealSummary {
  idMeal: string
  strMeal: string
  strMealThumb: string
}

/** One named single-ingredient filter response. */
export interface MealDbFilterResultGroup {
  queryKey: string
  meals: readonly MealDbMealSummary[] | null | undefined
}

/**
 * A summary ready for recipe-detail lookup.
 *
 * IDs, rather than meal names, are used for deduplication because titles are
 * not guaranteed to be unique or stable across TheMealDB responses.
 */
export interface FridgeRecipeCandidate {
  idMeal: string
  strMeal: string
  strMealThumb: string
  matchedFilterKeys: readonly string[]
}

export interface FridgeRecipeCandidatePage {
  candidates: FridgeRecipeCandidate[]
  nextOffset: number | null
  hasMore: boolean
}

interface MutableCandidate {
  idMeal: string
  strMeal: string
  strMealThumb: string
  matchedFilterKeys: Set<string>
}

/**
 * Combines TheMealDB filter responses into deterministically ordered recipe
 * candidates. Invalid groups and summaries are ignored instead of affecting
 * otherwise usable discovery results.
 */
export function aggregateFridgeRecipeCandidates(
  groups: readonly MealDbFilterResultGroup[] | null | undefined,
): FridgeRecipeCandidate[] {
  if (!Array.isArray(groups)) return []

  const candidatesById = new Map<string, MutableCandidate>()

  for (const group of groups) {
    const queryKey = trimmedString(group?.queryKey)
    if (!queryKey || !Array.isArray(group?.meals)) continue

    for (const summary of group.meals) {
      const idMeal = trimmedString(summary?.idMeal)
      const strMeal = trimmedString(summary?.strMeal)
      if (!idMeal || !strMeal) continue

      const strMealThumb = trimmedString(summary?.strMealThumb) ?? ''
      const existing = candidatesById.get(idMeal)

      if (existing) {
        existing.matchedFilterKeys.add(queryKey)
        if (!existing.strMealThumb && strMealThumb) {
          existing.strMealThumb = strMealThumb
        }
        continue
      }

      candidatesById.set(idMeal, {
        idMeal,
        strMeal,
        strMealThumb,
        matchedFilterKeys: new Set([queryKey]),
      })
    }
  }

  return [...candidatesById.values()]
    .map((candidate): FridgeRecipeCandidate => ({
      idMeal: candidate.idMeal,
      strMeal: candidate.strMeal,
      strMealThumb: candidate.strMealThumb,
      matchedFilterKeys: [...candidate.matchedFilterKeys].sort(compareText),
    }))
    .sort(compareCandidates)
}

/**
 * Returns one slice of an already ordered candidate list. Invalid offsets and
 * limits deliberately produce an empty page so callers never fetch by an
 * accidental position.
 */
export function pageFridgeRecipeCandidates(
  candidates: readonly FridgeRecipeCandidate[] | null | undefined,
  offset: number,
  limit: number,
): FridgeRecipeCandidatePage {
  if (
    !Array.isArray(candidates) ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !Number.isSafeInteger(limit) ||
    limit <= 0 ||
    offset >= candidates.length
  ) {
    return { candidates: [], nextOffset: null, hasMore: false }
  }

  const end = Math.min(candidates.length, offset + limit)
  const hasMore = end < candidates.length

  return {
    candidates: candidates.slice(offset, end),
    nextOffset: hasMore ? end : null,
    hasMore,
  }
}

function trimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed || null
}

function compareCandidates(
  left: FridgeRecipeCandidate,
  right: FridgeRecipeCandidate,
): number {
  return (
    right.matchedFilterKeys.length - left.matchedFilterKeys.length ||
    compareCaseInsensitiveText(left.strMeal, right.strMeal) ||
    compareText(left.idMeal, right.idMeal)
  )
}

function compareText(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

function compareCaseInsensitiveText(left: string, right: string): number {
  const normalizedLeft = left.toLowerCase()
  const normalizedRight = right.toLowerCase()

  if (normalizedLeft < normalizedRight) return -1
  if (normalizedLeft > normalizedRight) return 1
  return 0
}
