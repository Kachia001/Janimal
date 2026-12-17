import sharp from 'sharp'
import { randomInt } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { Injectable } from '@nestjs/common'
import { ApplicationError, InfrastructureError } from '../../../common/errors/app-error'

const root = process.env.VERCEL ? process.cwd() : resolve(__dirname, '../../../..')
const directory = join(root, 'assets/animals')
const presetName = /^(dog|cat|rabbit|other)-[0-9]+\.webp$/
const legacyName = /^[a-f0-9-]{36}\.webp$/

function groupFor(species: string) {
  const key = species.trim().toLowerCase()
  if (['개', '강아지', '반려견', '견', 'dog', 'puppy'].includes(key)) return 'dog'
  if (['고양이', '반려묘', '묘', 'cat', 'kitten'].includes(key)) return 'cat'
  if (['토끼', 'rabbit', 'bunny'].includes(key)) return 'rabbit'
  return 'other'
}

@Injectable()
export class AnimalImages {
  async normalize(input?: string[]) {
    if (!input) return undefined
    const result: string[] = []
    for (const data of input) {
      if (!/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(data))
        throw new ApplicationError('BAD_REQUEST')
      try {
        const source = sharp(Buffer.from(data.split(',')[1], 'base64'), {
          limitInputPixels: 4000000,
        })
        const meta = await source.metadata()
        if (meta.format !== 'webp' || (meta.pages ?? 1) > 1) throw new Error('Invalid photo')
        const photo = await source
          .rotate()
          .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer()
        result.push(photo.toString('base64'))
      } catch {
        throw new ApplicationError('BAD_REQUEST')
      }
    }
    return result
  }

  async pick(species: string) {
    const prefix = groupFor(species) + '-'
    try {
      const files = await readdir(directory, { withFileTypes: true })
      const choices = files.filter(
        (file) => file.isFile() && file.name.startsWith(prefix) && presetName.test(file.name),
      )
      if (!choices.length) throw new Error('No animal images available for ' + prefix)
      return choices[randomInt(choices.length)].name
    } catch (cause) {
      throw new InfrastructureError('DEPENDENCY_UNAVAILABLE', { cause })
    }
  }

  async read(name: string, signal: AbortSignal) {
    // Older records may still point to a locally uploaded UUID file.
    const folder = legacyName.test(name) ? join(root, 'uploads/animals') : directory
    if (!legacyName.test(name) && !presetName.test(name)) throw new ApplicationError('NOT_FOUND')
    try {
      return await readFile(join(folder, name), { signal })
    } catch (cause) {
      signal.throwIfAborted()
      if ((cause as NodeJS.ErrnoException).code === 'ENOENT')
        throw new ApplicationError('NOT_FOUND')
      throw new InfrastructureError('DEPENDENCY_UNAVAILABLE', { cause })
    }
  }
}
