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
cp .env.example .env     # then fill in your keys; .env is git-ignored
./mvnw spring-boot:run

# 2. Frontend (port 5173, proxies /api to 8080)
cd frontend
npm install
npm run dev
```

Exported environment variables override values in `backend/.env`.

Open http://localhost:5173 and allow camera access.

**No Azure key yet?** Start the backend with `DEMO_MODE=true ./mvnw spring-boot:run`. Every scan will return sample apple data so you can work on the UI.

> Browsers only allow camera access on `https://` or `localhost`. To test on your phone, deploy the app or use a tunnel such as `ngrok http 5173` or VS Code dev tunnels.

## Configuration

| Env var | Required | Default | Description |
|---|---|---|---|
| `AZURE_OPENAI_ENDPOINT` | yes* | | `https://<resource>.openai.azure.com` |
| `AZURE_OPENAI_API_KEY` | | | Azure OpenAI key. Leave empty to use Managed Identity (Azure) or `az login` (local) |
| `AZURE_OPENAI_DEPLOYMENT` | | `gpt-5-mini` | Deployment name of a GPT-5 family vision model |
| `AZURE_OPENAI_REASONING_EFFORT` | | `low` | `low`/`medium`/`high`; `minimal` also works on gpt-5-mini |
| `USDA_API_KEY` | | | Enables verified USDA nutrition values |
| `DEMO_MODE` | | `false` | Returns canned data without calling Azure |
| `CORS_ALLOWED_ORIGINS` | | `http://localhost:5173` | Comma-separated |
| `RATE_LIMIT_PER_MINUTE` | | `10` | Max scans per client IP per minute (`0` = off) |
| `RATE_LIMIT_PER_DAY` | | `100` | Max scans per client IP per day (`0` = off) |
| `GLOBAL_DAILY_SCAN_LIMIT` | | `2000` | Max scans per day across all users, a cost guard (`0` = off) |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | | | Turns on Application Insights monitoring |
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

The jar serves both the React app and the API.

## Deploy to Azure App Service

One-time setup with the Azure CLI. Replace the values in the first block.

```bash
RG=nutriscan-rg
LOCATION=eastus
APP=nutriscan-<unique>                  # URL is shown on the app's Overview page (Default domain)
OPENAI_RG=<resource group of your Azure OpenAI resource>
OPENAI_NAME=<your Azure OpenAI resource name>
GITHUB_REPO=<owner>/<repo>

# 1. App Service (Linux, Java 17) with a system-assigned managed identity
az group create -n $RG -l $LOCATION
az appservice plan create -g $RG -n $APP-plan --is-linux --sku B1
az webapp create -g $RG -p $APP-plan -n $APP --runtime "JAVA:17-java17"
az webapp update -g $RG -n $APP --https-only true
PRINCIPAL_ID=$(az webapp identity assign -g $RG -n $APP --query principalId -o tsv)

# 2. Let the app call Azure OpenAI without a key
OPENAI_ID=$(az cognitiveservices account show -g $OPENAI_RG -n $OPENAI_NAME --query id -o tsv)
az role assignment create --assignee-object-id $PRINCIPAL_ID --assignee-principal-type ServicePrincipal \
  --role "Cognitive Services OpenAI User" --scope $OPENAI_ID

# 3. Application Insights
az extension add -n application-insights
AI_CONN=$(az monitor app-insights component create -g $RG -a $APP-insights -l $LOCATION \
  --query connectionString -o tsv)

# 4. App settings (no AZURE_OPENAI_API_KEY: the managed identity is used)
az webapp config appsettings set -g $RG -n $APP --settings \
  AZURE_OPENAI_ENDPOINT=$(az cognitiveservices account show -g $OPENAI_RG -n $OPENAI_NAME --query properties.endpoint -o tsv) \
  AZURE_OPENAI_DEPLOYMENT=gpt-5-mini \
  USDA_API_KEY=<your USDA key> \
  RATE_LIMIT_PER_MINUTE=10 \
  APPLICATIONINSIGHTS_CONNECTION_STRING="$AI_CONN"

# 5. GitHub Actions deploy identity (OIDC, no secrets to rotate)
CLIENT_ID=$(az ad app create --display-name $APP-github --query appId -o tsv)
az ad sp create --id $CLIENT_ID
az role assignment create --assignee $CLIENT_ID --role "Website Contributor" \
  --scope $(az webapp show -g $RG -n $APP --query id -o tsv)
az ad app federated-credential create --id $CLIENT_ID --parameters '{
  "name": "github-main", "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:'$GITHUB_REPO':environment:production", "audiences": ["api://AzureADTokenExchange"]}'
echo "AZURE_CLIENT_ID=$CLIENT_ID"
echo "AZURE_TENANT_ID=$(az account show --query tenantId -o tsv)"
echo "AZURE_SUBSCRIPTION_ID=$(az account show --query id -o tsv)"
```

Then in GitHub, under **Settings → Secrets and variables → Actions**:

- Secrets: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` (printed above)
- Variable: `AZURE_WEBAPP_NAME` = `$APP`

Every push to `main` now runs `.github/workflows/deploy.yml`. It builds and tests, deploys the jar, and checks `/api/health`. Pull requests only build and test.

Do not also turn on App Insights in the portal's **Application Insights** blade: the app attaches its own agent, and enabling both would load two agents.

**Cost guardrails:**

- Add a monthly budget alert under **Cost Management → Budgets**.
- Cap the deployment's tokens-per-minute quota in Azure AI Foundry.
- Optionally, once the managed identity works, disable key auth on the OpenAI resource:
  `az resource update --ids $OPENAI_ID --set properties.disableLocalAuth=true`

## Tests

```bash
cd backend && ./mvnw test
```
