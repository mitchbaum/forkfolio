interface ParsedRecipe {
    title: string
    imageUrl: string | null;
    ingredients: string[];
    steps: string[];
    notes: string | null;
}

type ServiceRecipe = {
    title: string | null;
    imageUrl: string | null;
    ingredients: string[];
    steps: string[];
    notes: string[];
};


export async function contentsJson(url: string): Promise<ParsedRecipe> {
    const base = process.env.RECIPE_SERVICE_URL;
    const key = process.env.INTERNAL_API_KEY;
    if (!base || !key) {
        throw new Error("RECIPE_SERVICE_URL and INTERNAL_API_KEY must be set");
    }

    let res: Response;
    try {
        url = url.replace(" ", "")
        res = await fetch(`${base.replace(/\/$/, "")}/recipe/gen`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-api-key": key },
            body: JSON.stringify({ url }),
            // the service can make up to 3 fetches of 20s each (site, then Wayback lookup, then snapshot)
            signal: AbortSignal.timeout(65_000),
        })
    } catch (e) {
        const timedOut = e instanceof Error && e.name === "TimeoutError";
        throw new Error(`Recipe generator service error: ${timedOut ? "timed out" : "Recipe service unreachable"}`)
    }

    if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { detail?: unknown } | null;
        const detail = typeof body?.detail === "string" ? body.detail : `status ${res.status}`;
        throw new Error(`Recipe generator service error: ${detail}`);
    }

    const data = (await res.json()) as ServiceRecipe
    return {
        title: data.title?.trim() || "Untitled recipe",
        imageUrl: data.imageUrl ?? null,
        ingredients: data.ingredients ?? [],
        steps: data.steps ?? [],
        notes: data.notes?.length ? data.notes.join("\n") : null,
    }
}

export async function isValidImageUrl(url: string | null | undefined): Promise<boolean> {
    if (!url) return false
    try {
        const res = await fetch(url, { method: 'HEAD' })
        return res.ok && res.headers.get('content-type')?.startsWith('image/') === true
    } catch {
        return false
    }
}