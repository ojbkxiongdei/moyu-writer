import { uid, type Card, type Chapter, type Relation } from './model'

export const newPerson = (): Card => ({ id: uid(), kind: '角色', name: '', tag: '', note: '' })
export function personNames(person: Card) {
  return Array.from(
    new Set(
      [person.name, ...(person.aliases ?? '').split(/[、,，;；\n]/)]
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  )
}

export function mentions(person: Card, chapters: Chapter[]) {
  const terms = personNames(person)
  return chapters.flatMap((chapter) => {
    let start = Infinity
    let word = ''
    for (const term of terms) {
      const index = chapter.text.indexOf(term)
      if (index !== -1 && index < start) {
        start = index
        word = term
      }
    }
    if (!word) return []
    return [{ chapter, word, start }]
  })
}

// 关系链表示人与人之间的联系。单向关系也能反向查到，展示时保留原箭头。
export function shortestChain(relations: Relation[], start: string, end: string) {
  const adjacency = new Map<string, Relation[]>()
  for (const edge of relations) {
    for (const id of [edge.from, edge.to]) {
      if (!adjacency.has(id)) adjacency.set(id, [])
      adjacency.get(id)!.push(edge)
    }
  }
  const queue = [start]
  const previous = new Map<string, { id: string; edge: Relation }>()
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]
    if (current === end) break
    for (const edge of adjacency.get(current) ?? []) {
      const other = edge.from === current ? edge.to : edge.from
      if (other === start || previous.has(other)) continue
      previous.set(other, { id: current, edge })
      queue.push(other)
    }
  }
  if (!previous.has(end)) return []
  const path: { from: string; to: string; edge: Relation }[] = []
  for (let to = end; to !== start;) {
    const { id: from, edge } = previous.get(to)!
    path.push({ from, to, edge })
    to = from
  }
  return path.reverse()
}

export const related = (links: Relation[], id: string) =>
  links.filter((l) => l.from === id || l.to === id)
export function displayNames(people: Card[]) {
  const seen = new Map<string, number>()
  return new Map(
    people.map((c) => {
      const n = (seen.get(c.name) ?? 0) + 1
      seen.set(c.name, n)
      return [c.id, n === 1 ? c.name : c.name + ' (' + n + ')']
    }),
  )
}
