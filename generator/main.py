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
    return status in ("403", "429", "503") or "Just a moment..." in body[:2000]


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
    ingredients = clean_list(safe(scraper.ingredients, []))
    steps = clean_list(safe(scraper.instructions_list, []))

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