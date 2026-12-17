import { Module } from '@nestjs/common'
import { HealthModule } from './modules/health/health.module'
import { AuthModule } from './modules/auth/auth.module'
import { AnimalsModule } from './modules/animals/animals.module'
import { RequestsModule } from './modules/requests/requests.module'

@Module({
  imports: [HealthModule, AuthModule, AnimalsModule, RequestsModule],
})
export class AppModule {}
