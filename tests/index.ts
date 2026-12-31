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

  var notFounds = results.filter(r => typeof r.status === "number" && r.status == 404)
  console.log("Not founds:")
  for (const nf of notFounds) {
    console.log(nf.url)
  }
  console.log("not found count:", notFounds.length)

  var goods = results.filter(r => typeof r.status === "number" && r.status != 404).map(r => r.url)
  console.log("goods:")
  console.log(goods)
  
  // Summary calculations
  const successful = results.filter(
    r => typeof r.status === "number" && r.status >= 200 && r.status < 300
  ).length;

  const redirects = results.filter(
    r => typeof r.status === "number" && r.status >= 300 && r.status < 400
  ).length;

  const clientErrors = results.filter(
    r => typeof r.status === "number" && r.status >= 400 && r.status < 500
  ).length;

  const serverErrors = results.filter(
    r => typeof r.status === "number" && r.status >= 500
  ).length;

  const errors = results.filter(
    r => typeof r.status === "string"
  ).length;

  console.log("\n========== SUMMARY ==========\n");

  console.log(`Total URLs:       ${results.length}`);
  console.log(`Successful (2xx): ${successful}`);
  console.log(`Redirects (3xx):  ${redirects}`);
  console.log(`Client errors:    ${clientErrors}`);
  console.log(`Server errors:    ${serverErrors}`);
  console.log(`Request errors:   ${errors}`);

  console.log(
    `\nSuccess rate:     ${((successful / results.length) * 100).toFixed(1)}%`
  );

  console.log("\n=============================");
}

main().catch(console.error);
