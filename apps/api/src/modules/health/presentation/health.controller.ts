import { Controller, Get, Header } from '@nestjs/common'
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger'
import { Public } from '../../../common/access.guard'
import { RawResponse, RequestSignal } from '../../../common/operation.interceptor'
import { HealthService } from '../application/health.service'

const statusSchema = { type: 'object', properties: { status: { type: 'string', example: 'ok' } } }

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @Public()
  @RawResponse()
  @ApiOkResponse({ schema: statusSchema })
  check(@RequestSignal() signal: AbortSignal) {
    return this.health.check(signal)
  }

  @Get('ready')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        data: statusSchema,
        requestId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiServiceUnavailableResponse({ description: 'DB 연결 실패 또는 작업 제한 시간 초과' })
  ready(@RequestSignal() signal: AbortSignal) {
    return this.health.ready(signal)
  }
}
