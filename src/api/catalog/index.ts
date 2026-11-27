import request from '@/utils/request'

export type CatalogKind = 'ingredient' | 'category' | 'unit'
export type CatalogStatus = 'enabled' | 'disabled'
export type UnitDimension = 'mass' | 'volume' | 'count' | 'custom'

/** The same record is used in list/detail/save responses; IDs are always strings. */
export interface CatalogRecord {
  id: string
  code: string
  name: string
  status: CatalogStatus
  sortOrder: number
  version: number
  remark: string | null
  createdAt: string
  updatedAt: string
  referenceCount: number
  categoryId: string | null
  defaultUnitId: string | null
  categoryName: string | null
  unitName: string | null
  dimension: UnitDimension | null
  baseUnitId: string | null
  baseUnitName: string | null
  factorToBase: string | null
}

export interface CatalogForm {
  code: string
  name: string
  status: CatalogStatus
  sortOrder: number
  remark: string | null
  version?: number
  categoryId?: string
  defaultUnitId?: string
  dimension?: UnitDimension
  baseUnitId?: string
  /** Text input avoids binary floating-point arithmetic/rounding on the client. */
  factorToBase?: string
}

export interface CatalogQuery {
  pageNum: number
  pageSize: number
  name: string
  status: CatalogStatus | ''
  categoryId: string
}

interface CatalogResult<T> { code: number; msg: string; data: T }
export interface CatalogOptions { categories: CatalogRecord[]; units: CatalogRecord[] }
interface CatalogList { code: number; msg: string; rows: CatalogRecord[]; total: number }
interface CatalogSave extends CatalogResult<CatalogRecord> { duplicateName: boolean }

export function listCatalog(kind: CatalogKind, query: CatalogQuery): Promise<CatalogList> {
  return request({ url: `/catalog/${kind}/list`, method: 'get', params: query })
}

export function getCatalog(kind: CatalogKind, id: string): Promise<CatalogResult<CatalogRecord>> {
  return request({ url: `/catalog/${kind}/${id}`, method: 'get' })
}

export function getCatalogOptions(): Promise<CatalogResult<CatalogOptions>> {
  return request({ url: '/catalog/options', method: 'get' })
}

export function saveCatalog(kind: CatalogKind, id: string | undefined, form: CatalogForm): Promise<CatalogSave> {
  if (id === undefined) return request({ url: `/catalog/${kind}`, method: 'post', data: form })
  return request({ url: `/catalog/${kind}/${id}`, method: 'put', data: form })
}
