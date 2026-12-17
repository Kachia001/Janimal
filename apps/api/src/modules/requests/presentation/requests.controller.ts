import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Roles, type AuthenticatedRequest } from '../../../common/access.guard'
import { RequestSignal } from '../../../common/operation.interceptor'
import { RequestsService } from '../application/requests.service'
import { CancelDto, RequestQuery, ReviewRequestDto, SubmitRequestDto } from './request.dto'

@ApiTags('동물 문의·입양 신청')
@ApiBearerAuth()
@Controller()
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}

  @Post('animals/:animalId/requests')
  submit(
    @Param('animalId', ParseUUIDPipe) animalId: string,
    @Body() dto: SubmitRequestDto,
    @Req() request: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.requests.submit(animalId, request.user.id, dto, signal)
  }

  @Get('requests')
  @Header('Cache-Control', 'no-store')
  mine(
    @Query() query: RequestQuery,
    @Req() request: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.requests.list(query, request.user.id, signal)
  }

  @Get('requests/:id')
  @Header('Cache-Control', 'no-store')
  detail(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.requests.detail(id, request.user, signal)
  }

  @Patch('requests/:id/cancel')
  cancel(
    @Body() body: CancelDto,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.requests.cancel(id, request.user.id, signal, body.reply)
  }

  @Get('admin/requests')
  @Header('Cache-Control', 'no-store')
  @Roles('ADMIN', 'SUPER_ADMIN')
  inbox(@Query() query: RequestQuery, @RequestSignal() signal: AbortSignal) {
    return this.requests.list(query, undefined, signal)
  }

  @Patch('admin/requests/:id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewRequestDto,
    @Req() request: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.requests.review(id, request.user.id, dto, signal)
  }
}
