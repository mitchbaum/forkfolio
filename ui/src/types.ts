export type Recipe = {
    id: number
    title: string
    imageUrl?: string
    sourceUrl?: string
    ownerName: string
    ownerUsername: string
    ingredients: string[]
    steps: string[]
    notes?: string
    isPrivate: boolean
    createdAt: string
    updatedAt: string
}

export type RecipeUI = {
    id: number
    title: string
    imageUrl?: string
    sourceUrl?: string
    ownerName: string
    ownerUsername: string    
    ingredients: {data: string, checked: boolean}[]
    steps: string[]
    notes?: string
    isPrivate: boolean
    createdAt: string
    updatedAt: string
}

export type ErrorRes = {
    error: string
}