import { Module } from '@nestjs/common'
import { DatabaseModule } from '../../database/database.module'
import { HealthService } from './application/health.service'
import { HEALTH_REPOSITORY } from './domain/health.repository'
import { DrizzleHealthRepository } from './infrastructure/drizzle-health.repository'
import { HealthController } from './presentation/health.controller'
import { HealthGateway } from './presentation/health.gateway'

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController],
  providers: [
    HealthService,
    HealthGateway,
    { provide: HEALTH_REPOSITORY, useClass: DrizzleHealthRepository },
  ],
})
export class HealthModule {}
