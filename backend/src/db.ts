import { SQL } from 'bun'
import { config } from './config'

export const sql = new SQL(config.databaseUrl, { max: 20 })

export function isUniqueViolation(err: unknown) {
  return err instanceof SQL.PostgresError && err.errno === '23505'
}
