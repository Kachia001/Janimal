import { ChatHub } from '../application/chat-hub'
import { MemoDto, ScheduleDto } from './request.dto'
import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Roles, type AuthenticatedRequest } from '../../../common/access.guard'
import { ApplicationError } from '../../../common/errors/app-error'
import { RequestSignal } from '../../../common/operation.interceptor'
import { PageQuery, pageResult } from '../../../common/pagination'
import { ActivityRepository } from '../infrastructure/activity.repository'

@ApiTags('이력·알림·통계')
@ApiBearerAuth()
@Controller()
export class ActivityController {
  constructor(
    private readonly activity: ActivityRepository,
    private readonly hub: ChatHub,
  ) {}
  @Patch('admin/requests/:id/memo')
  @Roles('ADMIN', 'SUPER_ADMIN')
  memo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MemoDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.activity.memo(id, body.memo, signal)
  }
  @Patch('admin/requests/:id/schedule')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async schedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ScheduleDto,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    const row = await this.activity.schedule(id, req.user, body, signal)
    this.hub.inboxChanged(row.applicantId)
    return { scheduled: true }
  }
  @Get('requests/:id/history')
  @Header('Cache-Control', 'no-store')
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.activity.history(id, req.user, signal)
  }

  @Get('notifications')
  @Header('Cache-Control', 'no-store')
  async notifications(
    @Req() req: AuthenticatedRequest,
    @Query() query: PageQuery,
    @RequestSignal() signal: AbortSignal,
  ) {
    const { items, total, unread } = await this.activity.notifications(
      req.user.id,
      query.offset,
      query.size,
      signal,
    )
    return { ...pageResult(items, total, query), unread }
  }

  @Patch('notifications/read-all')
  async readAll(@Req() req: AuthenticatedRequest, @RequestSignal() signal: AbortSignal) {
    const result = await this.activity.read(req.user.id, undefined, signal)
    if (result.changed) this.hub.inboxChanged(req.user.id)
    return result
  }

  @Patch('notifications/:id/read')
  async read(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647)
      throw new ApplicationError('BAD_REQUEST')
    const result = await this.activity.read(req.user.id, Number(id), signal)
    if (result.changed) this.hub.inboxChanged(req.user.id)
    return result
  }

  @Get('admin/dashboard')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Header('Cache-Control', 'no-store')
  dashboard(@RequestSignal() signal: AbortSignal) {
    return this.activity.dashboard(signal)
  }
}
