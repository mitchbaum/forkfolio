import { recipeUrls } from "./urls";
import { writeFile } from "node:fs/promises";

const CONCURRENCY = 10;
const TIMEOUT_MS = 15000;

interface RecipeResult {
  url: string;
  status: number | string;
  ingredients?: number | null
  steps?: number | null
  notes?: boolean | null
}

async function checkUrl(url: string): Promise<RecipeResult> {
  try {
    const response = await fetch("http://localhost:3003/recipe/gen", {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url }),
    });

    const recipe = await response.json();

    return {
      url,
      status: response.status,
      ingredients: recipe.ingredients?.length ?? 0,
      steps: recipe.steps?.length ?? 0,
      notes: recipe.notes?.length > 0,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    return {
      url,
      status: `ERROR: ${message}`,
    };
  }
}

async function main() {
  console.log(`Checking ${recipeUrls.length} recipe URLs...\n`);

  const results: RecipeResult[] = [];

  // Process URLs in batches to avoid overwhelming servers.
  for (let i = 0; i < recipeUrls.length; i += CONCURRENCY) {
    const batch = recipeUrls.slice(i, i + CONCURRENCY);

    const batchResults = await Promise.all(
      batch.map((url) =>
        checkUrl(url)
      )
    );

    results.push(...batchResults);

    console.log(
      `Progress: ${results.length}/${recipeUrls.length}`
    );
  }
  
  const statusCounts = results.reduce((counts, result) => {
    const status = result.status ?? "ERROR";
    counts[status] = (counts[status] ?? 0) + 1;
    return counts;
  }, {} as Record<string | number, number>);

  console.log("\nStatus Code Summary:");
  console.table(
    Object.entries(statusCounts)
      .sort(([a], [b]) => String(a).localeCompare(String(b)))
      .map(([status, count]) => ({
        status,
        count,
      }))
  );

  await saveResults(results);
}


async function saveResults(results: RecipeResult[]) {
  const timestamp = new Date().toISOString();

  const escapeCsv = (value: unknown) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const csv = [
    ["URL", "STATUS", "INGREDIENTS", "STEPS", "NOTES"].map(escapeCsv).join(","),
    ...results.map((result) =>
      [
        result.url,
        result.status,
        result.ingredients ?? 0,
        result.steps ?? 0,
        result.notes ?? false,
      ].map(escapeCsv).join(",")
    ),
  ].join("\n");

  const filename = `${timestamp.replace(/[:.]/g, "-")}.csv`;

  await writeFile(`./results/${filename}`, csv, "utf-8");

  console.log(`Results saved to ./results/${filename}`);
}

main().catch(console.error);

