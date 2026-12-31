import { recipeUrls } from "./urls.ts";

const CONCURRENCY = 10;
const TIMEOUT_MS = 15000;

interface RecipeResult {
  url: string;
  status: number | string;
}

async function checkUrl(
  url: string
): Promise<RecipeResult> {
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "User-Agent": "Mozilla/5.0 RecipeURLChecker/1.0"
      }
    });

    // Cancel the body since we only need the response status.
    await response.body?.cancel();

    return {
      url,
      status: response.status
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    return {
      url,
      status: `ERROR: ${message}`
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

  console.log("\n========== RESULTS ==========\n");

  console.table(results);

  const statusCounts = results.reduce((counts, result) => {
    const status = result.status ?? "ERROR";
    counts[status] = (counts[status] ?? 0) + 1;
    return counts;
  }, {} as Record<string | number, number>);

  console.log("\n========== SUMMARY ==========\n");
  
  console.log("\nStatus Code Summary:");
  console.table(
    Object.entries(statusCounts)
      .sort(([a], [b]) => String(a).localeCompare(String(b)))
      .map(([status, count]) => ({
        status,
        count,
      }))
  );

  console.log("\n=============================");
}

main().catch(console.error);
