import { demoAnimals } from '../../../../fixtures/animals'
import type { Animal } from '~/services/center'

const DOG_ALIASES = ['개', '견', '강아지', 'dog', 'puppy', '반려견']
const CAT_ALIASES = ['고양이', '묘', 'cat', 'kitten', '반려묘']

export const EXAMPLE_ANIMALS: Animal[] = demoAnimals.map(({ imageName, ...animal }) => ({
  ...animal,
  imageUrl: '/images/' + imageName,
  example: true,
}))

export function category(species: string) {
  const normalized = species.toLowerCase()
  if (DOG_ALIASES.includes(normalized)) return '강아지'
  if (CAT_ALIASES.includes(normalized)) return '고양이'
  return '기타'
}

export function traits(animal: Animal) {
  const age = animal.ageMonths
  const ageLabel =
    age === null ? '나이 미상' : age < 12 ? age + '개월' : Math.floor(age / 12) + '살'
  const labels = [
    animal.breed || animal.species,
    { MALE: '수컷', FEMALE: '암컷', UNKNOWN: '성별 미상' }[animal.sex],
    ageLabel,
  ]
  return labels.join(' · ')
}
