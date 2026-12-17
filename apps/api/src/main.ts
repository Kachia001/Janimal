import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { configureApi } from './configure-api'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.enableShutdownHooks()
  configureApi(app)
  await app.listen(process.env.PORT ?? 4000)
}

void bootstrap()
