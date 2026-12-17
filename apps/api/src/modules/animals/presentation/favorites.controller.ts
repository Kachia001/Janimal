import { AnimalsService } from '../application/animals.service'
import { PageQuery } from '../../../common/pagination'
import {
  Controller,
  Query,
  Get,
  Post,
  Delete,
  Param,
  ParseUUIDPipe,
  Req,
  Header,
} from '@nestjs/common'
import { and, eq, isNull } from 'drizzle-orm'
import { DatabaseService } from '../../../database/database.service'
import { animals, favorites } from '../../../database/schema'
import type { AuthenticatedRequest } from '../../../common/access.guard'
import { ApplicationError } from '../../../common/errors/app-error'
import { RequestSignal } from '../../../common/operation.interceptor'

@Controller('favorites')
export class FavoritesController {
  constructor(
    private readonly database: DatabaseService,
    private readonly animalsService: AnimalsService,
  ) {}
  @Get('animals')
  @Header('Cache-Control', 'no-store')
  items(
    @Req() req: AuthenticatedRequest,
    @Query() page: PageQuery,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.animalsService.list(Object.assign(page, { favoriteFor: req.user.id }), signal)
  }
  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: AuthenticatedRequest, @RequestSignal() signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const rows = await tx
        .select({ id: animals.id })
        .from(favorites)
        .innerJoin(animals, eq(animals.id, favorites.animalId))
        .where(and(eq(favorites.userId, req.user.id), isNull(animals.deletedAt)))
      return rows.map((row) => row.id)
    })
  }
  @Post(':id')
  save(
    @Param('id', ParseUUIDPipe) animalId: string,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.database.transaction(signal, async (tx) => {
      const [animal] = await tx
        .select({ id: animals.id })
        .from(animals)
        .where(and(eq(animals.id, animalId), isNull(animals.deletedAt)))
        .for('share')
      if (!animal) throw new ApplicationError('NOT_FOUND')
      await tx.insert(favorites).values({ animalId, userId: req.user.id }).onConflictDoNothing()
      return { saved: true }
    })
  }
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) animalId: string,
    @Req() req: AuthenticatedRequest,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.database.transaction(signal, async (tx) => {
      await tx
        .delete(favorites)
        .where(and(eq(favorites.userId, req.user.id), eq(favorites.animalId, animalId)))
      return { saved: false }
    })
  }
}
