# Project NEXT — Mission Control

A React dashboard emulating the Project NEXT orchestration layer (Sense →
Create), built against the FMCG Social Sensor FastAPI service:

- `POST /api/social-sensor` → **Suggestion cards** (ranked signal feed)
- `POST /api/creative-generator` → **Creative direction** panel
- `POST /api/creative-generator/image` → **Generated content** gallery

Brand selection is exclusive to HUL's portfolio (Dove, Lifebuoy, Surf Excel,
Knorr, VWash, etc. — see `HUL_BRANDS` in `src/App.jsx`), and a persistent
**action corner** always shows the one next human decision in the pipeline
(pick a signal → approve creative → render image), mirroring Mission
Control's "two hard gates, everything else automatable" design.

## Setup

```bash
npm install
npm run dev
```

Then open the printed local URL (default `http://localhost:5173`).

## Pointing at your API

The app defaults to `http://127.0.0.1:8000`, matching the FMCG Social
Sensor's local Swagger UI. If your FastAPI service runs elsewhere, click the
settings gear (top right) in the app and update the API base URL — no code
change needed.

Make sure the FastAPI service has CORS enabled for the origin this app runs
on (e.g. `http://localhost:5173`), or browser requests to it will be
blocked. If you control the service, add something like:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
```

## Build for production

```bash
npm run build
npm run preview
```

## Project structure

```
project-next-mission-control/
├── index.html
├── package.json
├── vite.config.js
├── src/
│   ├── main.jsx      # React entry point
│   └── App.jsx        # Mission Control dashboard (all logic + styles)
└── README.md
```
