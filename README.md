# 🥗 NutriScan

Point your phone camera at any food and get its nutrition breakdown: calories, protein, carbs, fat, fiber, vitamins, and minerals. It also tells you which nutrients the food has the most of.

- **Backend:** Java 17 + Spring Boot 3 (`backend/`)
- **Frontend:** React 18 + Vite (`frontend/`)
- **AI:** Azure OpenAI GPT-5 family (vision), default `gpt-5-mini`, identifies the food and estimates nutrition
- **Nutrition data (optional):** USDA FoodData Central provides verified values

## How it works

```
React (camera) ──JPEG──▶ POST /api/scan (Spring Boot)
                              │
                              ├─▶ Azure OpenAI gpt-5-mini vision: "what food is this?" + estimates
                              ├─▶ USDA FoodData Central: verified per-100 g values (if key set)
                              └─▶ NutritionCalculator: per-serving values, % daily value,
                                  macro split, dominant macro, top 3 "richest in" nutrients
```

## Azure setup

1. In the [Azure portal](https://portal.azure.com), create an **Azure OpenAI** resource (or an Azure AI Foundry project).
2. In Azure AI Foundry → **Deployments**, deploy **`gpt-5-mini`** (cheap and fast) or **`gpt-5.1`** (more accurate). Both support image input. gpt-4o, gpt-4o-mini and gpt-4.1-mini are deprecated.
3. Copy the **endpoint** and **key** from the resource's *Keys and Endpoint* page.
4. Optional: get a free USDA key at https://fdc.nal.usda.gov/api-key-signup.html.

Cost: each scan sends one low-detail image plus a few hundred output and reasoning tokens, which is a fraction of a cent on gpt-5-mini.

## Run locally

Prerequisites: JDK 17+ and Node 18+.

```bash
# 1. Backend (port 8080)
cd backend
export AZURE_OPENAI_ENDPOINT=https://<your-resource>.openai.azure.com
export AZURE_OPENAI_API_KEY=<your-key>
export AZURE_OPENAI_DEPLOYMENT=gpt-5-mini      # your deployment name
export USDA_API_KEY=<optional>
./mvnw spring-boot:run

# 2. Frontend (port 5173, proxies /api to 8080)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and allow camera access.

**No Azure key yet?** Start the backend with `DEMO_MODE=true ./mvnw spring-boot:run`. Every scan will return sample apple data so you can work on the UI.

> Browsers only allow camera access on `https://` or `localhost`. To test on your phone, deploy the app or use a tunnel such as `ngrok http 5173` or VS Code dev tunnels.

## Configuration

| Env var | Required | Default | Description |
|---|---|---|---|
| `AZURE_OPENAI_ENDPOINT` | yes* | | `https://<resource>.openai.azure.com` |
| `AZURE_OPENAI_API_KEY` | yes* | | Azure OpenAI key |
| `AZURE_OPENAI_DEPLOYMENT` | | `gpt-5-mini` | Deployment name of a GPT-5 family vision model |
| `AZURE_OPENAI_REASONING_EFFORT` | | `low` | `low`/`medium`/`high`; `minimal` also works on gpt-5-mini |
| `USDA_API_KEY` | | | Enables verified USDA nutrition values |
| `DEMO_MODE` | | `false` | Returns canned data without calling Azure |
| `CORS_ALLOWED_ORIGINS` | | `http://localhost:5173` | Comma-separated |
| `PORT` | | `8080` | |

\* Not required when `DEMO_MODE=true`.

## API

`POST /api/scan` takes `multipart/form-data` with an `image` field (JPEG, PNG, or WebP, up to 10 MB).

```json
{
  "isFood": true,
  "foodName": "Apple (red, raw)",
  "servingDescription": "1 medium apple",
  "servingGrams": 182,
  "perServing": [{ "key": "protein", "label": "Protein", "amount": 0.5, "unit": "g", "dailyValuePercent": 1.1 }],
  "per100g": [ ... ],
  "macroSplit": { "proteinPercent": 2.1, "carbsPercent": 94.8, "fatPercent": 3.1 },
  "dominantMacro": "Carbohydrates",
  "richestIn": [{ "label": "Fiber", "dailyValuePercent": 15.6 }],
  "highlights": [ ... ],
  "healthTip": "...",
  "nutritionSource": "USDA FoodData Central | AI estimate"
}
```

`GET /api/health` reports which integrations are configured.

## Production build (single jar)

```bash
cd frontend && npm run build      # outputs into backend/src/main/resources/static
cd ../backend && ./mvnw package
java -jar target/nutriscan-backend-1.0.0.jar
```

The jar serves both the React app and the API, so it can be deployed to **Azure App Service** (Java 17 SE) or **Azure Container Apps**. Set the env vars above as App Settings.

## Tests

```bash
cd backend && ./mvnw test
```
