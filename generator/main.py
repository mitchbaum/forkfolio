"""Recipe service: POST a recipe URL, get structured JSON back.

POST /recipe/gen   {"url": "..."}
GET  /health
"""
import hmac
import ipaddress
import json
import os
import re
import socket
import subprocess
from urllib.parse import quote, urlparse

from bs4 import BeautifulSoup
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel
from recipe_scrapers import scrape_html

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
import logging

logger = logging.getLogger("uvicorn.error")

import time, json, re
from urllib.parse import quote
app = FastAPI(title="Forkfolio recipe service")

INTERNAL_API_KEY = os.environ.get("INTERNAL_API_KEY")
MAX_HTML_BYTES = 5_000_000


class GenRequest(BaseModel):
    url: str


class GenResponse(BaseModel):
    title: str | None
    imageUrl: str | None
    ingredients: list[str]
    steps: list[str]
    notes: list[str]

def require_key(x_api_key: str | None = Header(default=None)) -> None:
    if not INTERNAL_API_KEY:
        raise HTTPException(503, "Service not configured")
    if not x_api_key or not hmac.compare_digest(x_api_key, INTERNAL_API_KEY):
        raise HTTPException(401, "Unauthorized")


def assert_public_url(url: str) -> None:
    """Basic SSRF guard: http(s) only, and no private/loopback addresses."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise HTTPException(400, "Invalid URL")
    try:
        infos = socket.getaddrinfo(parsed.hostname, None)
    except socket.gaierror:
        raise HTTPException(400, "Could not resolve host")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise HTTPException(400, "URL not allowed")


def curl_get(url: str) -> tuple[str, str]:
    """Fetch a URL with curl. Returns (http_status, body)."""
    result = subprocess.run(
        [
            "curl", "-sSL", "--compressed",
            "--max-time", "20",
            "--max-filesize", str(MAX_HTML_BYTES),
            "--max-redirs", "5",
            "--proto", "=http,https",
            "--proto-redir", "=http,https",
            "-A", "Mozilla/5.0",
            "-w", "\n%{http_code}",
            url,
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise HTTPException(502, f"Fetch failed: {result.stderr.strip() or result.returncode}")
    body, _, status = result.stdout.rpartition("\n")
    return status, body


def is_blocked(status: str, body: str) -> bool:
    if "Just a moment..." in body[:2000]:
        return True
    return status not in ("200", "404", "410")

def _latest_200_timestamp(url: str) -> str | None:
    cdx = (
        "https://web.archive.org/cdx/search/cdx"
        f"?url={quote(url, safe='')}&output=json&fl=timestamp"
        "&filter=statuscode:200&limit=-1"
    )
    status, body = curl_get(cdx)
    if status != "200":
        logger.warning("wayback cdx status=%s url=%s", status, url)
        return None
    rows = json.loads(body)            # [["timestamp"], ["20240101123456"]]
    return rows[-1][0] if len(rows) > 1 else None


def _wayback_get(snapshot: str) -> tuple[str, str] | None:
    """One snapshot fetch with the 429/503 backoff. Returns (status, html) or None."""
    for attempt, delay in enumerate([0, 5, 12]):
        if delay:
            time.sleep(delay)
        try:
            status, html = curl_get(snapshot)
        except HTTPException as e:
            logger.warning("wayback fetch error attempt=%d err=%r", attempt, e.detail)
            if "curl: (7)" in str(e.detail):
                continue
            return None
        if status in ("429", "503"):
            logger.warning("wayback status=%s attempt=%d", status, attempt)
            continue
        return status, html
    return None

def fetch_from_wayback(url: str) -> str | None:
    # 1) fast path: closest capture, whatever its status was
    result = _wayback_get(f"https://web.archive.org/web/2id_/{url}")
    if result:
        status, html = result
        if status == "200" and not is_blocked(status, html) and _looks_like_recipe(html):
            return html
        logger.warning("wayback closest capture unusable status=%s url=%s", status, url)

    # 2) closest capture was a block page: find the latest capture that was a real 200
    try:
        ts = _latest_200_timestamp(url)
    except (HTTPException, ValueError, IndexError, TypeError) as e:
        logger.warning("wayback cdx error url=%s err=%r", url, e)
        return None
    if not ts:
        logger.info("wayback: no 200 capture exists url=%s", url)
        return None

    result = _wayback_get(f"https://web.archive.org/web/{ts}id_/{url}")
    if result:
        status, html = result
        if status == "200" and not is_blocked(status, html) and _looks_like_recipe(html):
            logger.info("wayback hit via cdx url=%s ts=%s", url, ts)
            return html
        logger.warning("wayback cdx snapshot unusable status=%s ts=%s", status, ts)
    return None

def _looks_like_recipe(html: str) -> bool:
    return '"@type":"Recipe"' in html or '"@type": "Recipe"' in html or "application/ld+json" in html

def fetch_html(url: str) -> str:
    status, body = curl_get(url)

    if is_blocked(status, body):
        archived = fetch_from_wayback(url)
        if archived:
            return archived
        raise HTTPException(422, "SITE_BLOCKED")

    if status != "200":
        raise HTTPException(502, f"Fetch failed: {status}")
    return body


def safe(fn, default=None):
    try:
        value = fn()
        return default if value is None else value
    except Exception:
        return default


def clean_list(items) -> list[str]:
    if isinstance(items, str):
        items = items.splitlines()
    out = []
    for item in items or []:
        text = " ".join(str(item).split())
        if text:
            out.append(text)
    return out

SEC_PREFIX = "SEC:"
GENERIC_SECTION_NAMES = {"steps", "instructions", "directions", "method", "ingredients"}

def section_label(name) -> str | None:
    """Turn a section heading into a 'SEC:Heading' marker, or None if it's generic/empty."""
    label = " ".join(str(name or "").split()).rstrip(":").strip()
    if not label or label.lower() in GENERIC_SECTION_NAMES:
        return None
    return SEC_PREFIX + label


def grouped_ingredients(scraper) -> list[str]:
    """Ingredients with 'SEC:' markers where the page groups them (e.g. 'For the sauce')."""
    out: list[str] = []
    for group in safe(scraper.ingredient_groups, []):
        items = clean_list(group.ingredients)
        if not items:
            continue
        label = section_label(group.purpose)
        if label:
            out.append(label)
        out.extend(items)
    return out or clean_list(safe(scraper.ingredients, []))


def is_type(node: dict, type_name: str) -> bool:
    kind = node.get("@type")
    return type_name in kind if isinstance(kind, list) else kind == type_name


def find_recipe_node(node):
    if isinstance(node, list):
        for item in node:
            found = find_recipe_node(item)
            if found:
                return found
        return None
    if not isinstance(node, dict):
        return None
    if is_type(node, "Recipe"):
        return node
    return find_recipe_node(node.get("@graph"))


def collect_steps(node, out: list[str]) -> None:
    if not node:
        return
    if isinstance(node, str):
        # only <br>, </p> and </li> start a new line; inline tags like <b> stay in the step
        text = re.sub(r"(?i)<br\s*/?>|</p>|</li>", "\n", node)
        text = BeautifulSoup(text, "html.parser").get_text()
        out.extend(clean_list(text.splitlines()))
    elif isinstance(node, list):
        for item in node:
            collect_steps(item, out)
    elif isinstance(node, dict):
        if is_type(node, "HowToSection") or "itemListElement" in node:
            inner: list[str] = []
            collect_steps(node.get("itemListElement"), inner)
            if inner:
                label = section_label(node.get("name"))
                if label:
                    out.append(label)
                out.extend(inner)
        else:
            text = node.get("text") or node.get("name")
            if isinstance(text, str):
                collect_steps(text, out)


def steps_with_sections(html: str, fallback: list[str]) -> list[str]:
    """Read HowToSection groups from the page's JSON-LD. The library's instructions_list()
    is flat, so use this only when the page actually has named sections."""
    soup = BeautifulSoup(html, "html.parser")
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or script.get_text())
        except ValueError:
            continue
        recipe = find_recipe_node(data)
        if not recipe:
            continue
        steps: list[str] = []
        collect_steps(recipe.get("recipeInstructions"), steps)
        if any(s.startswith(SEC_PREFIX) for s in steps):
            return steps
        break
    return fallback


@app.post("/recipe/gen", response_model=GenResponse, dependencies=[Depends(require_key)])
def generate(req: GenRequest) -> GenResponse:
    url = req.url.strip()
    assert_public_url(url)
    html = fetch_html(url)

    try:
        scraper = scrape_html(html=html, org_url=url, supported_only=False)
    except Exception as e:
        raise HTTPException(400, f"Could not parse recipe ({type(e).__name__})")

    title = safe(scraper.title)
    ingredients = grouped_ingredients(scraper)
    steps = steps_with_sections(html, clean_list(safe(scraper.instructions_list, [])))

    if not title and not ingredients and not steps:
        raise HTTPException(400, "No recipe found on that page")

    return GenResponse(
        title=title,
        imageUrl=safe(scraper.image),
        ingredients=ingredients,
        steps=steps,
        notes=clean_list(safe(scraper.notes, [])),
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    body = await request.body()
    logger.error("422 on %s | errors=%s | content-type=%s | body=%s",
                 request.url.path, exc.errors(),
                 request.headers.get("content-type"), body[:2000])
    return JSONResponse(status_code=422, content={"detail": exc.errors()})

@app.get("/health")
def health() -> dict:
    return {"ok": True}