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

    // --- Title ---
  const title =
    $('meta[property="og:title"]').attr('content') ||
    $('[itemprop="name"]').first().text().trim() ||
    $('h1').first().text().trim();

  // --- Image ---
  const imageUrl =
    $('meta[property="og:image"]').attr('content') ||
    $('[class*="recipe"] img').first().attr('src') ||
    null;

  // --- Ingredients ---
  const ingredients: string[] = [];
  $('[class*="ingredient"] li, [itemprop="recipeIngredient"]').each((_, el) => {
    const text = $(el).text().trim();
    if (text) ingredients.push(text);
  });

  // --- Steps ---
  const steps: string[] = [];
  $('[class*="instruction"] li, [class*="step"] li, [itemprop="recipeInstructions"] li').each((_, el) => {
    const text = $(el).text().trim();
    if (text) steps.push(text);
  });

  // --- Notes / Description ---
  const notes =
    $('[class*="notes"], [class*="description"], [itemprop="description"]').first().text().trim() ||
    $('meta[name="description"]').attr('content') ||
    null;

  return { title, imageUrl, ingredients, steps, notes };
}