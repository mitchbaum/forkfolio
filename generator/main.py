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


def fetch_from_wayback(url: str) -> str | None:
    """Return the Internet Archive's most recent saved copy of a page, or None.

    Used only when the live site blocks us. The copy can be out of date.
    """
    try:
        status, body = curl_get(f"https://archive.org/wayback/available?url={quote(url, safe='')}")
        if status != "200":
            return None
        closest = json.loads(body)["archived_snapshots"]["closest"]
        if not closest.get("available"):
            return None

        # Add the "id_" flag after the timestamp to get the original HTML,
        # without the Wayback toolbar or rewritten links.
        snapshot = re.sub(r"/web/(\d+)/", r"/web/\1id_/", closest["url"], count=1)
        snapshot = snapshot.replace("http://", "https://", 1)

        status, html = curl_get(snapshot)
        return html if status == "200" else None
    except (HTTPException, ValueError, KeyError, TypeError):
        return None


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


@app.get("/health")
def health() -> dict:
    return {"ok": True}