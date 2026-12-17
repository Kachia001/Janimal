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
import {
  ApiBearerAuth,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  IntersectionType,
  PickType,
} from '@nestjs/swagger'
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  type OnGatewayDisconnect,
} from '@nestjs/websockets'
import { Transform, Type } from 'class-transformer'
import { MaxLength, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator'
import type { Socket } from 'socket.io'
import { PageQuery } from '../../../common/pagination'
import { Roles, type AuthenticatedRequest } from '../../../common/access.guard'
import { RequestSignal } from '../../../common/operation.interceptor'
import { ApiGateway } from '../../../common/socket'
import { ChatHub, ChatService } from '../application/chat-hub'
import { SubmitRequestDto } from './request.dto'

class MessageDto extends PickType(SubmitRequestDto, ['message'] as const) {
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID('4') clientId?: string
}
class StartChatDto extends PickType(SubmitRequestDto, ['message'] as const) {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') clientId!: string
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(2147483647) greetingId?: number
}
class GreetingDto {
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 500)
  message!: string
}
class ReadDto {
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) throughId!: number
}
class RoomsDto extends PageQuery {
  @IsOptional() @IsUUID('4') room?: string
  @IsOptional() @IsUUID('4') animal?: string
  @IsOptional() @IsString() @MaxLength(100) q?: string
}
class CursorDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(2147483647) before?: number
  @ApiPropertyOptional() @Type(() => Number) @IsInt() @Min(0) @Max(2147483647) after = 0
  @ApiPropertyOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) size = 50
}
class RoomDto {
  @IsUUID('4') requestId!: string
}
class SocketMessageDto extends IntersectionType(RoomDto, MessageDto) {}
class SocketReadDto extends IntersectionType(RoomDto, ReadDto) {}

@ApiBearerAuth()
@ApiTags('문의 채팅')
@Controller()
export class ChatController {
  constructor(private readonly chats: ChatService) {}

  @Get('chats/greeting')
  @Header('Cache-Control', 'no-store')
  greeting(@RequestSignal() signal: AbortSignal) {
    return this.chats.greeting(signal)
  }

  @Patch('admin/chats/greeting')
  @Roles('ADMIN', 'SUPER_ADMIN')
  saveGreeting(@Body() input: GreetingDto, @RequestSignal() signal: AbortSignal) {
    return this.chats.saveGreeting(input.message, signal)
  }

  @Get('chats/unread')
  @Header('Cache-Control', 'no-store')
  unread(@Req() req: AuthenticatedRequest, @RequestSignal() signal: AbortSignal) {
    return this.chats.unread(req.user, signal)
  }

  @Get('chats')
  @Header('Cache-Control', 'no-store')
  mine(
    @Query() page: RoomsDto,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.list(req.user, false, page, signal)
  }
  @Get('admin/chats')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Header('Cache-Control', 'no-store')
  inbox(
    @Query() page: RoomsDto,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.list(req.user, true, page, signal)
  }
  @Post('animals/:animalId/chat')
  start(
    @Param('animalId', ParseUUIDPipe) id: string,
    @Body() input: StartChatDto,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.start(id, req.user, input, signal)
  }
  @Patch('admin/chats/:id/close')
  @Roles('ADMIN', 'SUPER_ADMIN')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.close(id, req.user, signal)
  }
  @Get('requests/:id/messages')
  @Header('Cache-Control', 'no-store')
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CursorDto,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.history(id, req.user, query.after, query.size, signal, query.before)
  }
  @Post('requests/:id/messages')
  send(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: MessageDto,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.send(id, req.user, input, signal)
  }
  @Patch('requests/:id/messages/read')
  read(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ReadDto,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.read(id, req.user, input.throughId, signal)
  }
}

@ApiGateway()
export class ChatGateway implements OnGatewayDisconnect {
  constructor(
    private readonly chats: ChatService,
    private readonly hub: ChatHub,
  ) {}

  @SubscribeMessage('chat:watch-staff')
  @Roles('ADMIN', 'SUPER_ADMIN')
  watchStaff(@ConnectedSocket() socket: Socket) {
    this.hub.watchStaff(socket)
    return { watching: true }
  }

  @SubscribeMessage('chat:watch-inbox')
  watchInbox(@ConnectedSocket() socket: Socket) {
    this.hub.watchInbox(socket, socket.data.user)
    return { watching: true }
  }

  @SubscribeMessage('chat:join')
  join(
    @ConnectedSocket() socket: Socket,
    @MessageBody() input: RoomDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.hub.join(socket, input.requestId, socket.data.user, signal)
  }
  @SubscribeMessage('chat:leave')
  leave(@ConnectedSocket() socket: Socket) {
    this.hub.leave(socket)
    return { left: true }
  }
  @SubscribeMessage('chat:send')
  send(
    @ConnectedSocket() socket: Socket,
    @MessageBody() input: SocketMessageDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.send(input.requestId, socket.data.user, input, signal)
  }
  @SubscribeMessage('chat:read')
  read(
    @ConnectedSocket() socket: Socket,
    @MessageBody() input: SocketReadDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.chats.read(input.requestId, socket.data.user, input.throughId, signal)
  }
  handleDisconnect(socket: Socket) {
    this.hub.leave(socket)
  }
}
