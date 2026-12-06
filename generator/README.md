# Forkfolio Recipe Generation Server

## Local dev init
Requires python3 v3.11.0 or newer
```bash
/opt/homebrew/bin/python3 --version     # needs 3.11.5 or newer
/opt/homebrew/bin/python3 -m venv .venv
source .venv/bin/activate
```
Install library
```bash
pip install --upgrade pip
pip install -r requirements.txt    # dependencies listed in .txt
```

Start the service 
```
INTERNAL_API_KEY=dev uvicorn main:app --reload --port 8000
```

Test the service, should respond in json
```
curl -s -X POST http://localhost:8000/recipe/gen \
  -H "Content-Type: application/json" -H "x-api-key: dev" \
  -d '{"url": "https://www.butterbeready.com/hibachi-steak-bowls/"}'
```