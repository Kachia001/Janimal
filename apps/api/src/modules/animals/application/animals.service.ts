import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import { ApplicationError } from '../../../common/errors/app-error'
import { pageResult, type PageQuery } from '../../../common/pagination'
import {
  ANIMAL_REPOSITORY,
  type AnimalInput,
  type AnimalFilter,
  type AnimalRecord,
  type AnimalRepository,
} from '../domain/animal.repository'
import { AnimalImages } from '../infrastructure/animal-images'

function publicAnimal({ imageName, ...animal }: AnimalRecord) {
  return {
    ...animal,
    imageUrl: imageName || animal.photoCount ? '/api/animals/' + animal.id + '/image' : null,
  }
}

@Injectable()
export class AnimalsService {
  constructor(
    @Inject(ANIMAL_REPOSITORY) private readonly repository: AnimalRepository,
    private readonly images: AnimalImages,
  ) {}

  async list(query: PageQuery & AnimalFilter, signal: AbortSignal) {
    const { items, total } = await this.repository.list(query, query.offset, query.size, signal)
    return pageResult(items.map(publicAnimal), total, query)
  }

  async update(id: string, input: Partial<AnimalInput>, signal: AbortSignal) {
    if (!Object.values(input).some((value) => value !== undefined))
      throw new ApplicationError('BAD_REQUEST')
    const imageName = input.species ? await this.images.pick(input.species) : undefined
    return publicAnimal(
      await this.repository.update(
        id,
        { ...input, photos: await this.images.normalize(input.photos), imageName },
        signal,
      ),
    )
  }

  remove(id: string, signal: AbortSignal) {
    return this.repository.remove(id, signal)
  }

  async find(id: string, signal: AbortSignal) {
    const animal = await this.repository.find(id, signal)
    if (!animal) throw new ApplicationError('NOT_FOUND')
    return publicAnimal(animal)
  }

  async create(input: AnimalInput, createdBy: string, signal: AbortSignal) {
    signal.throwIfAborted()
    const id = randomUUID()
    const imageName = await this.images.pick(input.species)
    const saved = await this.repository.create(
      { ...input, photos: await this.images.normalize(input.photos), id, createdBy, imageName },
      signal,
    )
    return { ...saved, imageUrl: '/api/animals/' + id + '/image' }
  }

  async image(id: string, signal: AbortSignal, index: string = '0') {
    if (!/^[0-4]$/.test(index)) throw new ApplicationError('BAD_REQUEST')
    const record = await this.repository.image(id, Number(index), signal)
    if (record?.photo) return Buffer.from(record.photo, 'base64')
    const name = index === '0' ? record?.name : null
    if (!name) throw new ApplicationError('NOT_FOUND')
    return this.images.read(name, signal)
  }
}
