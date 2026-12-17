export const HEALTH_REPOSITORY = Symbol('HealthRepository')

export interface HealthRepository {
  checkConnection(signal: AbortSignal): Promise<void>
}
