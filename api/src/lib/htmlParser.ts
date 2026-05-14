import * as cheerio from 'cheerio';

interface ParsedRecipe {
    title: string
    imageUrl: string | null;
    ingredients: string[];
    steps: string[];
    notes: string | null;
}

export async function parseRecipeFromUrl(url: string): Promise<ParsedRecipe> {
  const response = await fetch(url, {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
        'Connection': 'keep-alive'
    }
  });

  if (!response.ok) throw new Error(`Failed to fetch URL: ${response.status}`);

  const html = await response.text();
  const $ = cheerio.load(html);

// --- JSON-LD (primary strategy) ---
let jsonLd: any = null;
const jsonLdMatches = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || []

for (const match of jsonLdMatches) {
    try {
        const content = match.replace(/<script type="application\/ld\+json">/, '').replace(/<\/script>/, '')
        const parsed = JSON.parse(content)
        const recipe = Array.isArray(parsed)
        ? parsed.find((item: any) => item['@type'] === 'Recipe')
        : parsed['@type'] === 'Recipe'
        ? parsed
        : parsed['@graph']?.find((item: any) => item['@type'] === 'Recipe')
        if (recipe) {
            jsonLd = recipe
            break
        }
    } catch {}
}


  // --- Title ---
  const title =
    jsonLd?.name ||
    $('meta[property="og:title"]').attr('content') ||
    $('[itemprop="name"]').first().text().trim() ||
    $('h1').first().text().trim();

  // --- Image ---
  const rawImage = jsonLd?.image
  const imageUrl =
    (typeof rawImage === 'string' ? rawImage : null) ||
    rawImage?.url ||
    (Array.isArray(rawImage) ? rawImage[0]?.url || rawImage[0] : null) ||
    $('meta[property="og:image"]').attr('content') ||
    null

  // --- Ingredients ---
  const ingredients: string[] = jsonLd?.recipeIngredient || [];
  if (ingredients.length === 0) {
    $('[class*="ingredient"] li, [itemprop="recipeIngredient"]').each((_, el) => {
      const text = $(el).text().trim().replace(/^[^\w\d½⅓⅔¼¾⅛⅜⅝⅞]+/, '').trim()
      if (text) ingredients.push(text);
    });
  }

  const cleanText = (text: string) => text
    .replace(/<[^>]*>/g, '')
    .replace(/\n\s*\n/g, ' ')
    .replace(/\s+/g, ' ')
    // strip photo credit attributions at the end
    .replace(/\s*\/\s*Food Styling:.+$/i, '')
    .replace(/\s*\/\s*Prop Styling:.+$/i, '')
    .replace(/\s*\/\s*Photo by:.+$/i, '')
    .replace(/\s+[A-Z][a-z]+\s+[A-Z][a-z]+$/, '') // strip trailing "First Last" name
    .trim()

  // --- Steps ---
  const steps: string[] = [];
  if (jsonLd?.recipeInstructions) {
      for (const step of jsonLd.recipeInstructions) {
          if (typeof step === 'string') steps.push(cleanText(step));
          else if (step['@type'] === 'HowToStep') steps.push(cleanText(step.text));
          else if (step['@type'] === 'HowToSection') {
            // add the section name as a SEC: prefix
            if (step.name) steps.push(`SEC:${step.name}`)
            step.itemListElement?.forEach((s: any) => steps.push(cleanText(s.text)));
          }
      }
  }
  if (steps.length === 0) {
    $('[class*="instruction"], [class*="step"], [itemprop="recipeInstructions"]').each((_, el) => {
        const tag = el.tagName?.toLowerCase()
        if (['h2', 'h3', 'h4', 'h5'].includes(tag)) {
            const text = $(el).text().trim()
            if (text && text.toLowerCase() !== "instructions") steps.push(`SEC:${text}`)
        } else if (tag === 'li') {
            const text = cleanText($(el).text()).replace(/^[^\w\d½⅓⅔¼¾⅛⅜⅝⅞]+/, '').trim()
            if (text) steps.push(text)
        }
    })
}

  // --- Notes ---
  const notes =
    jsonLd?.description ||
    $('[class*="notes"], [class*="description"], [itemprop="description"]').first().text().trim() ||
    $('meta[name="description"]').attr('content') ||
    null;
  console.log({ title, imageUrl, ingredients, steps, notes })
  return { title, imageUrl, ingredients, steps, notes };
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