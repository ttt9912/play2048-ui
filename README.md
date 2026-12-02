# Prerequisites

- Node.js `^22.22.3`, `^24.15.0` or `>=26.0.0`
- npm `11.20.0` or newer
- The 2048 backend running on `http://localhost:8080`

# Run locally

```bash
npm install
npm start
```

Open http://localhost:4200.

# Run using Docker

The latest image is published on GitHub container registry:

```bash
docker run -p 4200:80 ghcr.io/ttt9912/play2048-ui:latest
```

Open http://localhost:4200.

## Build and run the image locally

```bash
docker build -t play2048-ui .
docker run --rm -p 4200:80 play2048-ui
```

## Backend connection

The container serves the UI with nginx and forwards `/api/` requests to `BACKEND_URL`
(default: `http://host.docker.internal:8080`, i.e. a backend whose port 8080 is published on your machine).
