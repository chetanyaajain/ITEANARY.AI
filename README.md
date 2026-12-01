<div align="center">

<img src="docs/assets/banner.svg" alt="Iteanary.ai: structured itineraries you can edit by chatting" width="100%">

<p>
  <a href="https://github.com/chetanyaajain/ITEANARY.AI/actions/workflows/ci.yml"><img src="https://github.com/chetanyaajain/ITEANARY.AI/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/MongoDB-optional-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB (optional)">
  <img src="https://img.shields.io/badge/OpenAI-Responses_API-412991?style=flat-square&logo=openai&logoColor=white" alt="OpenAI Responses API">
</p>

<p>
  <a href="#run-it-in-one-minute">Run it</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#api">API</a> ·
  <a href="#limitations-and-next-steps">Limitations</a>
</p>

</div>

---

Most AI trip planners hand you a wall of text. **Iteanary.ai returns a structured plan:** days, time slots, real places, neighbourhoods, costs and transit notes. You then change it by talking to it. "Add cafes to Day 1", "adjust for rainy weather", "make it more luxurious". Every change is saved as a version you can undo.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/01-trip-wizard.png" alt="Trip wizard: destination, dates, budget and vibe"></td>
    <td width="50%"><img src="docs/assets/screenshots/02-itinerary-board.png" alt="Generated Tokyo itinerary with budget, AI suggestions, version history and the live-edit copilot"></td>
  </tr>
  <tr>
    <td align="center"><sub>Four-step trip wizard</sub></td>
    <td align="center"><sub>Itinerary board, version history and live-edit copilot</sub></td>
  </tr>
</table>

<sub>Screenshots from a local run in zero-config mode (built-in planner, no OpenAI key). See below.</sub>

## Features

- **Structured generation.** The model must answer in a JSON schema (days → activities, with time, place, neighbourhood, cost, booking and transit notes), so the UI never has to parse prose.
- **Edit by chatting.** Ask for a mood, weather, budget or pace change, or regenerate a single day. The current itinerary is sent as context, so a change doesn't reset the trip.
- **Quality repair.** Every AI answer passes through [`repairItineraryQuality`](backend/src/services/itineraryQuality.js). A day with fewer than 3 activities, generic placeholders ("Central Market", the bare city name) or repeated places is rebuilt from curated data.
- **Version history.** Undo, redo and restore any earlier version. Activities can be reordered within a day.
- **Save, share, export.** Sessions get a `shareId` link, and export uses the browser's print-to-PDF.
- **Zero-config fallback.** With no API key, a built-in planner with curated profiles for Tokyo, Seoul, Lisbon, Reykjavik, Paris and New York keeps the whole app usable. With no database, sessions live in memory.

## Run it in one minute

```bash
git clone https://github.com/chetanyaajain/ITEANARY.AI.git
cd ITEANARY.AI
npm --prefix backend install && npm --prefix frontend install

npm run dev:backend      # http://localhost:5050  (terminal 1)
npm run dev:frontend     # http://localhost:5173  (terminal 2)
```

With no `.env` at all, this runs the built-in planner with in-memory storage. To use real AI generation and persistence:

```bash
cp backend/.env.example backend/.env
```

<details>
<summary><b>Configuration</b></summary>

| Variable | Default | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | *(empty)* | Turns on AI generation; when empty, the built-in planner is used |
| `OPENAI_MODEL` | `gpt-5-mini` in code | Model for generation and edits |
| `MONGODB_URI` | *(empty)* | Turns on persistent sessions and share links; when empty, they are kept in memory |
| `FRONTEND_URL` | `http://localhost:5173` | **The only origin CORS allows.** Set it to your deployed frontend URL, or to `http://localhost:4173` for `vite preview` |
| `PORT` | `5050` | API port |
| `VITE_API_URL` (frontend) | `http://localhost:5050` | API base URL |

</details>

## How it works

```mermaid
flowchart LR
  W["Trip wizard<br/>React + Framer Motion"] -->|POST /generate-itinerary| G{"OPENAI_API_KEY set?"}
  G -- yes --> O["OpenAI Responses API<br/>json_schema output"]
  G -- no --> F["Built-in planner<br/>curated city profiles"]
  O -->|"error"| F
  O --> Q["repairItineraryQuality<br/>rebuilds thin / generic / repeated days"]
  Q --> S[("MongoDB<br/>or in-memory Map")]
  F --> S
  S --> B["Itinerary board<br/>versions · undo · share · PDF"]
  B -->|POST /modify-itinerary<br/>message + current itinerary| G
```

<details>
<summary><b>Project structure</b></summary>

```text
backend/src/
  routes/itineraryRoutes.js     REST endpoints, Mongo-or-memory session store
  services/openaiService.js     prompts, Responses API calls, JSON schema
  services/itineraryQuality.js  quality-repair pass over AI output
  services/fallbackData.js      curated city profiles + built-in planner
  utils/normalizers.js          JSON cleanup, history entries
backend/test/                   node:test suite
frontend/src/
  components/                   TripWizard, ItineraryBoard, ChatPanel, GenerationOverlay
  utils/api.js                  API client
```

</details>

## API

| Method | Path | Body | Returns |
|---|---|---|---|
| `GET` | `/health` | | `{ ok, service }` |
| `POST` | `/generate-itinerary` | trip input (destination, dates, budget, interests, style) | `{ shareId, itinerary, history, messages }` |
| `POST` | `/modify-itinerary` | `{ shareId, message, itinerary, tripInput, regenerateDay? }` | the updated session |
| `POST` | `/save-itinerary` | a session | `{ saved: true, shareId }` |
| `GET` | `/itinerary/:shareId` | | a shared session |

## Testing

```bash
npm --prefix backend test         # 9 tests: quality repair, JSON cleanup, fallback copy
npm --prefix frontend run build   # production build
```

CI runs both on every push and pull request ([`ci.yml`](.github/workflows/ci.yml)).

## Limitations and next steps

- **The response doesn't say which planner produced it.** If an OpenAI call fails, the user silently gets the built-in plan. Adding a `source: "ai" | "fallback"` field would make that visible.
- **No request validation.** `tripLength` and the other inputs are passed through unchecked. A schema (zod or similar) with sensible limits is the next step.
- **Built-in neighbourhood labels need a content pass.** Some activities are tagged with the wrong area.
- Error responses include the raw `error.message`, which is fine locally but should be generic in production.
- Export uses the browser's print dialog rather than a generated PDF.
