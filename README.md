# Play 2048 UI

Angular frontend for the 2048 game. Use the **arrow keys** — or **swipe** the board on a touchscreen — to move the tiles.

The game logic, the AI suggestion and the full documentation (rules, assumptions, Docker Compose setup
for the whole stack) live in the backend repository: https://github.com/ttt9912/play2048-backend.

## Run locally

#### Prerequisites

- Node.js `^22.22.3`, `^24.15.0` or `>=26.0.0`
- npm `11.20.0` or newer
- The 2048 backend running on `http://localhost:8080`

```bash
npm install
npm start
```

Open the app at http://localhost:4200.

The dev server forwards `/api` requests to the backend on `http://localhost:8080` (see `proxy.conf.json`).

## Build and run using Docker

```bash
docker build -t play2048-ui .
docker run --rm -p 4200:80 play2048-ui
```

### Backend connection

The container serves the UI with nginx and forwards `/api/` requests to `BACKEND_URL`
(default: `http://host.docker.internal:8080`.

## Test and build

```bash
npm test
npm run build
```

## Build API from spec

```bash
npm run api:generate
```
