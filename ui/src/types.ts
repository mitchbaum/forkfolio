export type Recipe = {
    id: number
    title: string
    imageUrl?: string
    sourceUrl?: string
    ownerId: string
    ingredients: string[]
    steps: string[]
    notes?: string
    isPrivate: boolean
    createdAt: string
    updatedAt: string
}

export type ErrorRes = {
    error: string
}