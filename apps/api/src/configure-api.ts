import type { NestExpressApplication } from '@nestjs/platform-express'
import type { INestApplication } from '@nestjs/common'
import { HttpAdapterHost, Reflector } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AccessGuard } from './common/access.guard'
import { HttpErrorFilter, requestLog } from './common/http'
import { OperationInterceptor } from './common/operation.interceptor'
import { validation } from './common/validation'
import { webOrigins } from './common/web-origins'
import { AuthService } from './modules/auth/application/auth.service'

export function configureApi(app: INestApplication) {
  app.setGlobalPrefix('api')
  app.use(requestLog)
  ;(app as NestExpressApplication).useBodyParser('json', { limit: '3500kb' })
  app.enableCors({ origin: webOrigins, exposedHeaders: ['X-Request-Id'] })
  app.useGlobalGuards(new AccessGuard(app.get(Reflector), app.get(AuthService)))
  app.useGlobalInterceptors(new OperationInterceptor(app.get(Reflector)))
  app.useGlobalPipes(validation)
  app.useGlobalFilters(new HttpErrorFilter(app.get(HttpAdapterHost)))

  if (process.env.SWAGGER_ENABLED === 'true' && process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('동물보호센터 API')
      .setVersion('0.1')
      .addBearerAuth()
      .build()
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config))
  }
}
