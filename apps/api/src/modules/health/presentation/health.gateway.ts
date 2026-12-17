import { SubscribeMessage } from '@nestjs/websockets'
import { Public } from '../../../common/access.guard'
import { RawResponse, RequestSignal } from '../../../common/operation.interceptor'
import { ApiGateway } from '../../../common/socket'
import { HealthService } from '../application/health.service'

@ApiGateway()
export class HealthGateway {
  constructor(private readonly health: HealthService) {}

  @SubscribeMessage('health:ping')
  @Public()
  @RawResponse()
  ping(@RequestSignal() signal: AbortSignal) {
    return this.health.check(signal)
  }
}
