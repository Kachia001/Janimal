import { FavoritesController } from './presentation/favorites.controller'
import { Module } from '@nestjs/common'
import { DatabaseModule } from '../../database/database.module'
import { AnimalsService } from './application/animals.service'
import { ANIMAL_REPOSITORY } from './domain/animal.repository'
import { AnimalImages } from './infrastructure/animal-images'
import { DrizzleAnimalRepository } from './infrastructure/drizzle-animal.repository'
import { AnimalsController } from './presentation/animals.controller'

@Module({
  imports: [DatabaseModule],
  controllers: [AnimalsController, FavoritesController],
  providers: [
    AnimalsService,
    AnimalImages,
    { provide: ANIMAL_REPOSITORY, useClass: DrizzleAnimalRepository },
  ],
})
export class AnimalsModule {}
