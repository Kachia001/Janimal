export const ANIMAL_REPOSITORY = Symbol('AnimalRepository')

export interface AnimalInput {
  name: string
  species: string
  photos?: string[]
  breed?: string | null
  sex?: 'MALE' | 'FEMALE' | 'UNKNOWN'
  ageMonths?: number | null
  description?: string | null
}

export type NewAnimal = AnimalInput & { id: string; createdBy: string; imageName: string }

export interface AnimalRecord {
  id: string
  name: string
  species: string
  breed: string | null
  sex: NonNullable<AnimalInput['sex']>
  ageMonths: number | null
  description: string | null
  photoCount: number
  imageName: string | null
  createdAt: Date
  adoptionAvailable: boolean
}

export interface AnimalFilter {
  favoriteFor?: string
  q?: string
  species?: string
  sex?: AnimalInput['sex']
  available?: 'true' | 'false'
}

export interface AnimalRepository {
  update(
    id: string,
    input: Partial<AnimalInput> & { imageName?: string },
    signal: AbortSignal,
  ): Promise<AnimalRecord>
  remove(id: string, signal: AbortSignal): Promise<{ id: string }>
  list(
    filter: AnimalFilter,
    offset: number,
    size: number,
    signal: AbortSignal,
  ): Promise<{ items: AnimalRecord[]; total: number }>
  find(id: string, signal: AbortSignal): Promise<AnimalRecord | undefined>
  create(animal: NewAnimal, signal: AbortSignal): Promise<{ id: string; createdAt: Date }>
  image(
    id: string,
    index: number,
    signal: AbortSignal,
  ): Promise<{ name: string | null; photo: string | null } | undefined>
}
