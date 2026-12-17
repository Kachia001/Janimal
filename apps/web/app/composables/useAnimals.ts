import { center } from '~/services/center'
import { category, EXAMPLE_ANIMALS } from '~/utils/animals'

export function useAnimals(favoritesOnly: boolean) {
  const site = useSiteStore()
  const account = useAccountStore()
  const filter = ref('전체')
  const search = ref('')
  const key = computed(() =>
    favoritesOnly && account.member ? 'favorites-' + account.member.id : 'animals',
  )
  const { data, error, refresh, status } = useAsyncData(key, async () => {
    const token = favoritesOnly ? account.token : ''
    const load = (page: number) =>
      token ? center.favoriteAnimals(token, page) : center.animals(page)
    const first = await load(1)
    const animals = [...first.items]
    for (let page = 2; page <= first.totalPages; page++) animals.push(...(await load(page)).items)
    return animals
  })
  const demo = computed(() => !(favoritesOnly && account.member) && !data.value?.length)
  const results = computed(() => {
    const source = demo.value ? EXAMPLE_ANIMALS : [...(data.value || [])]
    if (favoritesOnly && !demo.value) {
      const listed = new Set(source.map((animal) => animal.id))
      source.push(...EXAMPLE_ANIMALS.filter((animal) => !listed.has(animal.id)))
    }
    const query = search.value.trim().toLowerCase()
    return source.filter((animal) => {
      if (favoritesOnly && !site.isFavorite(animal)) return false
      const speciesCategory = category(animal.species)
      if (filter.value !== '전체' && speciesCategory !== filter.value) return false

      const searchFields = [animal.name, animal.breed, animal.species, speciesCategory]
      return searchFields.some((field) => field?.toLowerCase().includes(query))
    })
  })
  return { filter, search, results, demo, error, refresh, status }
}
