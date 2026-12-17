import {
  Body,
  Controller,
  Delete,
  Patch,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  StreamableFile,
  UseInterceptors,
} from '@nestjs/common'
import { NoFilesInterceptor } from '@nestjs/platform-express'
import { ApiBearerAuth, ApiConsumes, ApiProduces, ApiTags } from '@nestjs/swagger'
import { Public, Roles, type AuthenticatedRequest } from '../../../common/access.guard'
import { RawResponse, RequestSignal } from '../../../common/operation.interceptor'
import { AnimalsService } from '../application/animals.service'
import { CreateAnimalDto, AnimalQuery, UpdateAnimalDto } from './create-animal.dto'

@ApiTags('동물')
@Controller('animals')
export class AnimalsController {
  constructor(private readonly animals: AnimalsService) {}

  @Public()
  @Get()
  list(@Query() query: AnimalQuery, @RequestSignal() signal: AbortSignal) {
    return this.animals.list(query, signal)
  }

  @Patch(':id')
  @ApiBearerAuth()
  @Roles('ADMIN', 'SUPER_ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateAnimalDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.animals.update(id, input, signal)
  }

  @Delete(':id')
  @ApiBearerAuth()
  @Roles('ADMIN', 'SUPER_ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string, @RequestSignal() signal: AbortSignal) {
    return this.animals.remove(id, signal)
  }

  @Public()
  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string, @RequestSignal() signal: AbortSignal) {
    return this.animals.find(id, signal)
  }

  @Post()
  @Roles('ADMIN', 'SUPER_ADMIN')
  @ApiBearerAuth()
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(NoFilesInterceptor({ limits: { fields: 6, fieldSize: 8192 } }))
  create(
    @Req() request: AuthenticatedRequest,
    @Body() input: CreateAnimalDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.animals.create(input, request.user.id, signal)
  }

  @Get(':id/image')
  @Public()
  @RawResponse()
  @ApiProduces('image/webp')
  @Header('X-Content-Type-Options', 'nosniff')
  async image(
    @Param('id', ParseUUIDPipe) id: string,
    @RequestSignal() signal: AbortSignal,
    @Query('photo') index?: string,
  ) {
    const content = await this.animals.image(id, signal, index)
    return new StreamableFile(content, { type: 'image/webp' })
  }
}
