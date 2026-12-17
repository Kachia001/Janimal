import { Module } from '@nestjs/common'
import { DatabaseModule } from '../../database/database.module'
import { RequestsService } from './application/requests.service'
import { REQUEST_REPOSITORY } from './domain/request.repository'
import { DrizzleRequestRepository } from './infrastructure/drizzle-request.repository'
import { RequestsController } from './presentation/requests.controller'
import { AuthModule } from '../auth/auth.module'
import { ChatRepository } from './infrastructure/chat.repository'
import { ActivityRepository } from './infrastructure/activity.repository'
import { ChatService, ChatHub } from './application/chat-hub'
import { ChatController, ChatGateway } from './presentation/chat'
import { ActivityController } from './presentation/activity.controller'

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [RequestsController, ChatController, ActivityController],
  providers: [
    RequestsService,
    ChatRepository,
    ChatService,
    ChatHub,
    ChatGateway,
    ActivityRepository,
    { provide: REQUEST_REPOSITORY, useClass: DrizzleRequestRepository },
  ],
})
export class RequestsModule {}
