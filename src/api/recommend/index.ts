import request from '@/utils/request'
import type { DishTag, DishRevision, IngredientLine } from '@/api/dish'
import type { CatalogRecord } from '@/api/catalog'
export type RuleKind = 'role' | 'template' | 'policy' | 'dietary'
export interface RuleSettings {
  category: 'hot' | 'cold' | 'soup' | null
  scene: 'family' | 'party' | 'lunchbox' | null; people: number | null
  roles: { roleId: string; count: number }[]; hardTarget: number; hardTagId: string | null
  portionMode: 'linear_to_people' | 'fixed_servings' | null; fixedServings: number | null
  taste: string; effort: 'easy' | 'normal' | 'serious'
  preferredMin: number | null; preferredMax: number | null; maxDifficulty: number | null; maxMinutes: number | null
  tasteWeights: { tagId: string; weight: number }[]; ingredientIds: string[]
}
export interface RuleForm { code: string; name: string; status: 'draft' | 'enabled' | 'disabled'; sortOrder: number; version?: number; body: RuleSettings }
export interface RuleConfig extends RuleForm { id: string; kind: RuleKind; version: number; updatedAt: string }
export interface RuleOptions {
  role: RuleConfig[]; template: RuleConfig[]; policy: RuleConfig[]; dietary: RuleConfig[]
  tags: DishTag[]; ingredients: CatalogRecord[]
  dishes: { id: string; name: string; status: string; revisionId: string }[]
}
export interface Assignment { dishId: string; roleIds: string[]; defaultRoleId: string | null; version: number }
export interface TrialForm { templateId: string; policyId: string; mode: 'enabled' | 'draft'; dietaryIds: string[]; ingredientIds: string[]; excludedDishIds: string[]; seed: number | null; current: { roleId: string; dishId: string; revisionId: string; locked: boolean }[]; replaceIndex: number | null }
export interface TrialResult {
  success: boolean; reason: 'OK' | 'NO_COMBINATION' | 'SEARCH_LIMIT'; messages: string[]; seed: string; visited: number
  template: RuleConfig; policy: RuleConfig; mode: 'enabled' | 'draft'
  candidates: { roleId: string; roleName: string; required: number; before: number; eligible: number; excluded: Record<string, number> }[]
  items: { roleId: string; roleName: string; hard: boolean; targetServings: number; portionFactor: string; revision: DishRevision; requirements: IngredientLine[] }[]
}
interface Result<T> { code: number; msg: string; data: T }
interface Page<T> { code: number; msg: string; rows: T[]; total: number }
export function ruleOptions(): Promise<Result<RuleOptions>> { return request({ url: '/recommend/options', method: 'get' }) }
export function listRules(kind: RuleKind, params: { pageNum: number; pageSize: number; name: string; status: string }): Promise<Page<RuleConfig>> { return request({ url: `/recommend/configs/${kind}`, method: 'get', params }) }
export function getRule(kind: RuleKind, id: string): Promise<Result<RuleConfig>> { return request({ url: `/recommend/configs/${kind}/${id}`, method: 'get' }) }
export function saveRule(kind: RuleKind, id: string | undefined, data: RuleForm): Promise<Result<RuleConfig>> {
  return request({ url: id === undefined ? `/recommend/configs/${kind}` : `/recommend/configs/${kind}/${id}`, method: id === undefined ? 'post' : 'put', data })
}
export function getAssignment(id: string): Promise<Result<Assignment>> { return request({ url: `/recommend/assignments/${id}`, method: 'get' }) }
export function saveAssignment(data: Assignment): Promise<Result<Assignment>> { return request({ url: `/recommend/assignments/${data.dishId}`, method: 'put', data }) }
export function trialRule(data: TrialForm): Promise<Result<TrialResult>> { return request({ url: '/recommend/trial', method: 'post', data }) }
export function newRule(kind: RuleKind): RuleForm {
  return { code: '', name: '', status: kind === 'role' || kind === 'dietary' ? 'enabled' : 'draft', sortOrder: 0,
    body: { category: null, scene: null, people: null, roles: [], hardTarget: 0, hardTagId: null, portionMode: null, fixedServings: null,
      taste: 'any', effort: 'normal', preferredMin: null, preferredMax: null, maxDifficulty: null, maxMinutes: null, tasteWeights: [], ingredientIds: [] } }
}
