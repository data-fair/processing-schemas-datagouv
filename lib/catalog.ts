/**
 * Lecture du catalogue public de schema.data.gouv.fr.
 * Le catalogue est un fichier statique : https://schema.data.gouv.fr/schemas.json
 */
import type { AxiosInstance } from 'axios'

export interface CatalogVersion {
  version_name: string
  schema_url: string
}

export interface CatalogEntry {
  name: string
  title: string
  description?: string
  schema_type?: string
  homepage?: string
  external_doc?: string
  external_tool?: string
  contact?: string
  labels?: string[]
  examples?: { title?: string, path?: string }[]
  versions: CatalogVersion[]
  schema_url?: string
  [key: string]: unknown
}

export interface TableSchemaResponse {
  [key: string]: unknown
}

export const CATALOG_URL = 'https://schema.data.gouv.fr/schemas.json'

const FETCH_TIMEOUT = 30000

/**
 * Les URL des schémas viennent du contenu du catalogue : elles passent par le client
 * axios du traitement, qui refuse les adresses non publiques (SSRF).
 * Il ne suit pas les redirections par défaut (maxRedirects: 0), d'où l'option explicite.
 */
export const fetchJSON = async (url: string, axios: AxiosInstance): Promise<any> => {
  let res
  try {
    res = await axios.get(url, { timeout: FETCH_TIMEOUT, maxRedirects: 5, responseType: 'json' })
  } catch (err: any) {
    const status = err.status ?? err.response?.status
    if (status) throw new Error(`Erreur HTTP ${status} en interrogeant ${url}`)
    throw err
  }
  return typeof res.data === 'string' ? JSON.parse(res.data) : res.data
}

export const fetchCatalog = async (axios: AxiosInstance): Promise<CatalogEntry[]> => {
  const catalog = await fetchJSON(CATALOG_URL, axios)
  if (!Array.isArray(catalog?.schemas)) {
    throw new Error(`Le catalogue ${CATALOG_URL} n'a pas la structure attendue (liste "schemas" absente).`)
  }
  return catalog.schemas
}

/** Seuls les table schemas sont importables comme jeux de données éditables tabulaires. */
export const tabularEntries = (entries: CatalogEntry[]): CatalogEntry[] =>
  entries.filter(e => e.schema_type === 'tableschema')

const compareVersions = (a: string, b: string): number => {
  const pa = a.split('.')
  const pb = b.split('.')
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = Number(pa[i])
    const nb = Number(pb[i])
    if (Number.isFinite(na) && Number.isFinite(nb)) {
      if (na !== nb) return na - nb
    } else if (pa[i] !== pb[i]) {
      return (pa[i] ?? '').localeCompare(pb[i] ?? '')
    }
  }
  return 0
}

/** La dernière version publiée d'une entrée du catalogue. */
export const latestVersion = (entry: CatalogEntry): CatalogVersion => {
  if (!Array.isArray(entry.versions) || !entry.versions.length) {
    throw new Error(`Le schéma "${entry.name}" n'expose aucune version dans le catalogue.`)
  }
  return [...entry.versions].sort((a, b) => compareVersions(a.version_name, b.version_name)).at(-1)!
}
