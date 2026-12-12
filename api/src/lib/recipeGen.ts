const AWAKE_WINDOW_MS = 5 * 60 * 1000 // assume service is awake for 5 minutes
const WAKE_TIMEOUT_MS = 60_000 // give up waking after 60 seconds

const base = process.env.RECIPE_SERVICE_URL

let lastSuccess = 0
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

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
    const key = process.env.INTERNAL_API_KEY;
    if (!base || !key) {
        throw new Error("RECIPE_SERVICE_URL and INTERNAL_API_KEY must be set");
    }
    await wakeGenerator()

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

// kick the Railway python generator server awake before passing the recipe URL to be abstracted
async function wakeGenerator(): Promise<void> {
  if (Date.now() - lastSuccess < AWAKE_WINDOW_MS) return;

  const deadline = Date.now() + WAKE_TIMEOUT_MS;
  let delay = 500;

  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/health`, {
        signal: AbortSignal.timeout(5_000),
      });
      if (res.ok) {
        lastSuccess = Date.now();
        return;
      }
    } catch {
      // connection refused / timeout while the container boots, keep retrying
    }
    await sleep(delay);
    delay = Math.min(delay * 1.5, 3_000);
  }
  throw new Error("Generator service failed to wake up");
}