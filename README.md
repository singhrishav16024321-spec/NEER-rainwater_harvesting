# NEER · Rainwater Harvesting Intelligence Platform

Every Drop Counts. Every Decision Matters.

![Dashboard](dashboard.png)

Villages can experience shortages even when annual rainfall appears ample. NEER compares monthly collection potential to calendar demand, models a tank and screens seven interventions using site evidence. Results are preliminary. See [methods](methodology.md), [assumptions](assumptions.md), [field dictionary](data-dictionary.md), [mobile view](mobile.png) and [example PDF](example-report.pdf).

## Windows quick start

Extract the archive first. Use Python 3.11+ with pip and PowerShell. From the NEER folder run:

    powershell -ExecutionPolicy Bypass -File .\start.ps1

Open http://127.0.0.1:8011 and keep the terminal open. Ctrl+C stops the service. The script installs dependencies in backend/.venv. The compiled UI is included. Internet access is needed for first-time dependency installation and OpenStreetMap tiles. No accounts or paid services are required. If the address is already running, open it without starting another process.

The root opens the landing page. Choose **Explore the dashboard**, or open http://127.0.0.1:8011/dashboard.html#/dashboard directly. Earlier links with a dashboard route such as `/#/rainfall-analysis` still open the corresponding view.

## Selected village and household estimates

The workspace defaults to Hesaraghatta, Bengaluru Urban, Karnataka, with 2023 rainfall and 2011 Census demographics. The case-study baseline seeds once and existing assessments remain in the database. Use the year picker to add assessments for Hesaraghatta. To access the previous multi-village workspace and fictional demonstration, set `$env:NEER_WORKSPACE_MODE='all'` before restarting.

- The Census of India records 8,166 residents, 2,002 households, and 630.4 hectares for village 612865. [District Census Handbook, Bangalore, Part A](https://censusindia.gov.in/nada/index.php/catalog/584/download/1984/DH_2011_2918_PART_A_DCHB_BANGALORE.pdf#page=170)
- The approximate village pin is 13.1220° N, 77.4717° E. [Maps of India village entry](https://www.mapsofindia.com/villages/karnataka/bangalore/bangalore-north/hesaraghatta.html)
- The twelve rainfall values total 671.3 mm. They sum the 365 daily precipitation values from January through December 2023 in Asia/Kolkata time. The API returned a grid point at 13.110721° N, 77.459015° E. These are gridded historical estimates near the village. [Source query](https://archive-api.open-meteo.com/v1/archive?latitude=13.122&longitude=77.4717&start_date=2023-01-01&end_date=2023-12-31&daily=precipitation_sum&timezone=Asia%2FKolkata)

The dashboard pairs the Census counts and 2023 gridded rainfall with a complete planning model. Starting inputs include 55 litres per person per day, 85,000 m² of catchment across four surface groups, 5 ML of storage, a ₹45 lakh budget and planning ratings for seven structure alternatives. These inputs are editable. Confirm site conditions, costs and usable volumes locally before using the results for design or procurement. The update fills the original Hesaraghatta seed only if its assessment inputs are unchanged.

The landing page offers a household guest session. It requires no credentials and ends when the page reloads or the visitor selects **End guest session**. The calculator uses the published rainfall baseline, the entered household demand, roof area and material, and tank capacity. The backend evaluates the request without writing household inputs or results to the database. A zero-litre tank models direct use within each monthly time step. Roofing coefficients and 80% collection efficiency are illustrative. This model supports preliminary non-potable planning.

## Database and API

### Public Vercel demo

Deploy the repository root as a FastAPI project. The root `main.py` enables the public mode and serves the committed frontend build from `frontend/dist`. The public version ships the Hesaraghatta planning baseline, runs household estimates and scenarios without storage, and supports reports and CSV downloads. Local SQLite files, saved assessments, and credentials are excluded. The shared baseline is read-only online. Continue to use the local startup script for editable assessments.

The backend creates backend/neer.db on first start when run from backend. The fictional 2025 example seeds automatically. No database server is needed. Use Data Management to export a JSON backup and restore it into another installation. Restore updates matching years sequentially. Back up first. For an exact SQLite backup stop the server before copying the database. For a different file set $env:NEER_DB to its path. Alternatively set $env:MONGO_URI to a MongoDB connection string before startup. Mongo uses neer.assessments. Changing stores does not migrate data. The example environment files document variables and are not automatically loaded.

React and Vite provide the UI in frontend/main.jsx with hash navigation, Axios, Inter and Lucide. charts.jsx uses Recharts and Leaflet. pages.jsx contains data editors and support.jsx handles scenarios and scoring. backend/app/main.py validates, stores and serves annual records. engine.py calculates results from inputs. report.py renders current saved assessments with ReportLab. The server returns the production frontend from frontend/dist.

Open /docs for interactive FastAPI documentation. Under /api/v1, GET /villages reads records and catalogue names. PUT /villages/{village-year} saves a complete year. Preserve updated on edits. DELETE on the same path removes it. GET /villages/{village-year}/report downloads a PDF. POST /calculate evaluates a record without saving, POST /rainfall parses a CSV string and POST /reset restores only demo-2025. GET /health checks availability.

## Demonstration in multi-village mode

1. Open the 2025 demo. Inspect a metric to see its monthly values. Expected potential is 13.49 ML and demand is 24.09 ML. Compare July with dry months.
2. Inspect the source areas and coefficients under Catchment Analysis. In Water Balance try a different tank capacity and save. Inspect overflow and unmet demand.
3. Review shortlisted structures, edit evidence and weights, then compare the eligible scores under Recommendations.
4. Select Low rainfall under Scenario Simulator and run it. Save a named copy. Export the baseline PDF and CSV under Reports. Settings can reset the demo.

## Using real survey data

Choose New village from Village Profile. Give the village its own record and choose a year. Record sources, population, location, soil type, available land, groundwater depth and budget. Save changes on each page before navigating away. In Rainfall Analysis enter readings or download and fill the CSV template for that year. Use year,month,rainfall_mm,source with one row per known month, up to 2 KB. Missing rainfall remains unknown. Add combined catchment areas, site-specific coefficients and efficiency. Confirm per-person demand and any additional daily totals. Review the tank and record shortlisted structures, costs, checks, evidence and scores. Use the year selector to add another year. Recheck copied inputs. Never relabel demo values as field measurements.

## Development and testing

Install Node 22.12+ or 24 for development. Run in separate terminals from the repository root.

    cd backend
    python -m venv .venv
    .\.venv\Scripts\Activate.ps1
    python -m pip install -r requirements.txt
    python -m pytest -q
    python -m uvicorn app.main:app --reload --port 8000

    cd frontend
    npm ci
    npm run dev

Vite serves http://localhost:5173 and proxies /api to port 8000. Run npm run build after UI changes. Restart FastAPI if the dist folder did not exist at launch. To test the compiled app against a disposable local database with Microsoft Edge installed:

    cd frontend
    $env:URL_NEER='http://127.0.0.1:8011'
    npm test
    # Run the legacy multi-village workflow against a server with NEER_WORKSPACE_MODE=all.
    node workflow.mjs

Use port 8000 instead for a development backend. Set `NEER_CAPTURE_SCREENSHOTS=1` before running the first test to refresh screenshots. The second creates a temporary survey and deletes it on completion. Backend tests use an isolated database. Tested on Windows with Python 3.14 and Node 24.

## Deployment and limits

Use the bundled production build with Uvicorn bound to loopback. For an internal server configure persistent storage, TLS, authentication, authorization, upload limits, backups and allowed origins before enabling remote access. No public write service or user accounts are configured. This is a single-user academic tool. Inputs are embedded per year and the client loads all years. Use modest datasets. The PDF uses standard Latin fonts. Map tiles need network access. There is no automatic IMD ingestion, GIS polygon editor, multi-structure flow routing, or historical PDF archive. Exports are generated on demand. Scenario ratings depend on manual evidence. Verification flags are user declarations. Further work includes multi-user transactions, regional fonts and field validation of coefficients and scoring. The MongoDB option needs testing against a live server.

## Academic project

Rainwater Harvesting Potential and Feasibility Assessment for a Selected Village. BMS Institute of Technology and Management, Computer Science and Engineering, Environmental Science. Faculty guide Mrs. Geeta Patil. Darsh Mishra (1BY24CS065), Dheeraj Kumar Adiandhra (1TE24CS104), Ashish Ranjan (1TE24CS073), Rishav Kumar Singh (1TE24CS243).

The original village illustration was generated for NEER. Design references include [AquaCheck](https://dribbble.com/shots/27076643-AquaCheck-Water-Management-Dashboard-UI) and [Awwwards visual storytelling](https://assets.awwwards.com/awards/gallery/2020/10/live-presentation-chiara-denis-petr.pdf). No source artwork from these designs is bundled.
