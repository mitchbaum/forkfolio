export type Recipe = {
    id: number
    title: string
    imageUrl?: string
    sourceUrl?: string
    ownerId: string
    ingredients: [string]
    steps: [string]
    notes?: string
    isPrivate: boolean
    createdAt: Date
    updatedAt: Date
    cookbooks?: [Cookbook]
}

export type Cookbook = {
    id: number
    ownerId: string
    title: string
    createdAt: Date
    updatedAt: Date
    recipeCount?: number
    recipes?: [Recipe]
}
