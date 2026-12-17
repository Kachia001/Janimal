import { Injectable } from '@nestjs/common'
import { and, count, desc, eq, isNull, isNotNull, inArray, sql } from 'drizzle-orm'
import { ApplicationError, DomainError } from '../../../common/errors/app-error'
import { DatabaseService, type Transaction } from '../../../database/database.service'
import { animals, animalRequests, favorites } from '../../../database/schema'
import type {
  AnimalRepository,
  NewAnimal,
  AnimalFilter,
  AnimalInput,
} from '../domain/animal.repository'

const accepted = and(
  eq(animalRequests.animalId, animals.id),
  inArray(animalRequests.status, ['APPROVED', 'COMPLETED']),
)
const visible = isNull(animals.deletedAt)

function animalQuery(tx: Transaction) {
  return tx
    .select({
      id: animals.id,
      name: animals.name,
      species: animals.species,
      breed: animals.breed,
      sex: animals.sex,
      ageMonths: animals.ageMonths,
      description: animals.description,
      imageName: animals.imageName,
      photoCount: sql<number>`coalesce(jsonb_array_length(${animals.photos}),0)`.mapWith(Number),
      createdAt: animals.createdAt,
      adoptionAvailable: isNull(animalRequests.id).mapWith(Boolean),
    })
    .from(animals)
    .leftJoin(animalRequests, accepted)
}

@Injectable()
export class DrizzleAnimalRepository implements AnimalRepository {
  constructor(private readonly database: DatabaseService) {}

  list(filter: AnimalFilter, offset: number, size: number, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const where = and(
        visible,
        filter.favoriteFor
          ? inArray(
              animals.id,
              tx
                .select({ id: favorites.animalId })
                .from(favorites)
                .where(eq(favorites.userId, filter.favoriteFor)),
            )
          : undefined,
        filter.species ? eq(animals.species, filter.species) : undefined,
        filter.sex ? eq(animals.sex, filter.sex) : undefined,
        filter.available === 'true'
          ? isNull(animalRequests.id)
          : filter.available === 'false'
            ? isNotNull(animalRequests.id)
            : undefined,
        filter.q
          ? sql`strpos(lower(concat_ws(' ',${animals.name},${animals.breed},${animals.species})),lower(${filter.q}))>0`
          : undefined,
      )
      const items = await animalQuery(tx)
        .where(where)
        .orderBy(desc(animals.createdAt), desc(animals.id))
        .limit(size)
        .offset(offset)
      const [row] = await tx
        .select({ total: count() })
        .from(animals)
        .leftJoin(animalRequests, accepted)
        .where(where)
      return { items, total: row.total }
    })
  }

  find(id: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [animal] = await animalQuery(tx).where(and(visible, eq(animals.id, id)))
      return animal
    })
  }

  update(id: string, input: Partial<AnimalInput> & { imageName?: string }, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [current] = await tx
        .select({ species: animals.species })
        .from(animals)
        .where(and(visible, eq(animals.id, id)))
        .for('update')
      if (!current) throw new ApplicationError('NOT_FOUND')
      await tx
        .update(animals)
        .set({
          ...input,
          imageName: input.species === current.species ? undefined : input.imageName,
        })
        .where(eq(animals.id, id))
      const [animal] = await animalQuery(tx).where(eq(animals.id, id))
      return animal
    })
  }

  remove(id: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [removed] = await tx
        .update(animals)
        .set({ deletedAt: new Date() })
        .where(and(visible, eq(animals.id, id)))
        .returning({ id: animals.id })
      if (!removed) throw new ApplicationError('NOT_FOUND')
      const [open] = await tx
        .select({ id: animalRequests.id })
        .from(animalRequests)
        .where(
          and(
            eq(animalRequests.animalId, id),
            inArray(animalRequests.status, ['PENDING', 'APPROVED']),
          ),
        )
        .limit(1)
      if (open) throw new DomainError('CONFLICT')
      return removed
    })
  }

  create(animal: NewAnimal, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [saved] = await tx.insert(animals).values(animal).returning({
        id: animals.id,
        createdAt: animals.createdAt,
      })
      return saved
    })
  }

  image(id: string, index: number, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [row] = await tx
        .select({
          name: animals.imageName,
          photo: sql<string | null>`${animals.photos} ->> ${index}::int`,
        })
        .from(animals)
        .where(and(visible, eq(animals.id, id)))
      return row
    })
  }
}
