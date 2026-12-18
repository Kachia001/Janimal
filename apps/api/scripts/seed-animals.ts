import { demoAnimals } from '../../../fixtures/animals'
import { DatabaseService } from '../src/database/database.service'
import { animals, users } from '../src/database/schema'

// Keep the required creator reference independent of real accounts and admin setup.
const createdBy = '917fedf2-d64b-460e-b307-ce3829c109f9'

export function seedAnimals(database: DatabaseService) {
  return database.transaction(AbortSignal.timeout(10000), async (tx) => {
    await tx
      .insert(users)
      .values({
        id: createdBy,
        email: createdBy + '@withdrawn.invalid',
        passwordHash: '',
        withdrawnAt: new Date(),
      })
      .onConflictDoNothing({ target: users.id })

    // The gallery sorts by creation time, newest first.
    const now = Date.now()
    const inserted = await tx
      .insert(animals)
      .values(
        demoAnimals.map((animal, index) => ({
          ...animal,
          description:
            animal.description + '\n입양 신청 테스트용 동물로, 예시 사진을 사용했습니다.',
          createdBy,
          createdAt: new Date(now - index),
        })),
      )
      .onConflictDoNothing({ target: animals.id })
      .returning({ id: animals.id })
    return inserted.length
  })
}

if (require.main === module) {
  const database = new DatabaseService()
  seedAnimals(database)
    .then((count) => console.log('새로 등록한 동물 수:', count))
    .catch((error: Error) => {
      console.error(
        '동물 등록 실패',
        error.cause instanceof Error ? error.cause.message : error.message,
      )
      process.exitCode = 1
    })
    .finally(() => database.onModuleDestroy())
}
