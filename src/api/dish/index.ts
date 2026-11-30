import request from '@/utils/request'
import type { CatalogRecord } from '@/api/catalog'

export type TagType = 'cuisine' | 'food_type' | 'taste' | 'scene' | 'attribute'
export interface DishTag {
  id: string; code: string; name: string; tagType: TagType
  status: 'enabled' | 'disabled'; sortOrder: number; version: number; referenceCount: number
}
export interface TagForm {
  code: string; name: string; tagType: TagType; status: 'enabled' | 'disabled'; sortOrder: number; version?: number
}
export interface DishProfile {
  schemaVersion: 1; name: string; coverKey: string
  cuisineTagId: string | null; foodTypeTagId: string | null; tagIds: string[]
  difficulty: number | null; durationMinutes: number | null
  caloriesKcal: string | null; calorieBasis: 'per_serving' | 'per_100g' | null
  nutritionNote: string; tags: DishTag[]
}
export interface IngredientLine {
  lineKey: string; ingredientId: string; quantityMode: 'numeric' | 'text'
  amount: string | null; unitId: string | null; amountText: string | null; purpose: string; scalable: boolean
  ingredientName?: string | null; categoryName?: string | null; unitName?: string | null
}
export interface RecipeStep { stepKey: string; sortOrder: number; instruction: string; timerSeconds: number | null }
export interface RecipeContent { schemaVersion: 1; baseServings: number | null; ingredients: IngredientLine[]; steps: RecipeStep[]; tips: string }
export interface DishForm { code: string; profile: DishProfile; content: RecipeContent; version?: number }
export interface DishRevision {
  id: string; dishId: string; revisionNo: number; sourceVersion: number; publishedAt: string; publishedBy: string
  profile: DishProfile; content: RecipeContent
}
export interface DishRecord extends DishForm {
  id: string; status: 'draft' | 'listed' | 'unlisted'; version: number; currentRevisionId: string | null
  currentRevision: DishRevision | null; updatedAt: string; validationErrors: string[]
}
export interface DishOptions { tags: DishTag[]; ingredients: CatalogRecord[]; units: CatalogRecord[] }
export interface DishQuery { pageNum: number; pageSize: number; name: string; status: string; cuisine: string; foodType: string }
interface Result<T> { code: number; msg: string; data: T }
interface Page<T> { code: number; msg: string; rows: T[]; total: number }

export function listDishes(query: DishQuery): Promise<Page<DishRecord>> {
  return request({ url: '/dish/list', method: 'get', params: query })
}
export function getDish(id: string): Promise<Result<DishRecord>> { return request({ url: `/dish/${id}`, method: 'get' }) }
export function dishOptions(): Promise<Result<DishOptions>> { return request({ url: '/dish/options', method: 'get' }) }
export function saveDish(id: string | undefined, data: DishForm): Promise<Result<DishRecord>> {
  return request({ url: id === undefined ? '/dish' : `/dish/${id}`, method: id === undefined ? 'post' : 'put', data })
}
export function publishDish(id: string, version: number): Promise<Result<DishRecord>> {
  return request({ url: `/dish/${id}/publish`, method: 'post', data: { version } })
}
export function dishStatus(id: string, version: number, status: string): Promise<Result<DishRecord>> {
  return request({ url: `/dish/${id}/status`, method: 'put', data: { version, status } })
}
export function dishRevisions(id: string): Promise<Result<DishRevision[]>> { return request({ url: `/dish/${id}/revisions`, method: 'get' }) }
export function listDishTags(query: { pageNum: number; pageSize: number; type: string; name: string }): Promise<Page<DishTag>> {
  return request({ url: '/dish/tags', method: 'get', params: query })
}
export function saveDishTag(id: string | undefined, data: TagForm): Promise<Result<DishTag>> {
  return request({ url: id === undefined ? '/dish/tags' : `/dish/tags/${id}`, method: id === undefined ? 'post' : 'put', data })
}
export function uploadDishCover(file: File): Promise<{ code: number; msg: string; fileName: string }> {
  const data = new FormData(); data.append('file', file)
  return request({ url: '/common/upload', method: 'post', data, headers: { 'Content-Type': 'multipart/form-data' } })
}
