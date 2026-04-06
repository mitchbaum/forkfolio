import { GoogleGenAI } from "@google/genai";

type Recipe = {
    imageUrl: string
    title: string
    ingredients: string[]
    steps: string[]
    notes: string
}

const ai = new GoogleGenAI({})

export default async function main(url: string): Promise<Recipe | null> {
   const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
            `Extract recipe from ${url} as JSON: {"imageUrl:": "", "title":"","ingredients":[],"steps":[],"notes":""}.  Include only recipe content, no ads/comments. Return only JSON.`,
        ],
        config: {
        tools: [{urlContext: {}}],
        responseMimeType: "application/json"
        }
    })
    
    const rawText = response.text

    if (!rawText) return null

    const cleanJson = rawText.replace(/^```json\s*/, "").replace(/```$/, "").trim()

    try {
        const recipe = JSON.parse(cleanJson)
        return recipe as Recipe
    } catch (e) {
        console.error("Failed to parse JSON. Raw text was:", rawText)
        const jsonMatch = rawText.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]) as Recipe
        }
        throw new Error("Could not find valid JSON in response")
    }
        
}