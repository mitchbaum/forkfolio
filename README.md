<img width="136" height="49" alt="Screenshot 2026-07-23 at 1 37 46 PM" src="https://github.com/user-attachments/assets/ab86daec-d5fb-4bfa-8dc4-24d5edca2ba9" />


# Forkfolio Web UI and API

_TypeScript · Svelte · REST · PostgreSQL · ElysiaJS · Bun_

## Purpose

1. House the basic front end to view shared recipes in the browser
2. Backend REST API server code to communicate with the Postgres database
    - Supports the iOS app and web fetch

## Features
UI:
- Fetched by recipe id, show the recipe details in a mobile first responsive user interface
- Responsive to monitor, tablet, and phone
- Single page app viewer without modification buttons
- No login required
- View non-private recipes
- Share recipe and source buttons

API:
- Routes for handling:
  - .get() recipe, search, user
  - .post() create recipe, edit recipe, generate recipe, create user, create cookbook, edit cookbook
  - .delete() delete recipe, delete cookbook, remove fork, delete user

Generator:
  - Python recipe generator service: POST a recipe URL, get structured JSON back

## How To Use
Example url: https://my-forkfolio.vercel.app/recipe?id=1
