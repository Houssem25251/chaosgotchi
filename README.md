# Chaosgotchi

A virtual pet that lives inside a backend service. Feed it or it starves: the process crashes, and Kubernetes brings it back as a new generation. Built to practice DevOps end to end: API, Docker, CI/CD, observability, security scans and Kubernetes.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/pet` | Pet status (health, hunger, happiness, generation, cursed) |
| POST | `/pet/feed` | Lowers hunger |
| POST | `/pet/play` | Raises happiness |
| POST | `/chaos/curse` | Makes the service slow and flaky (`{"seconds": 30}`) |
| GET | `/health` | Health check |
| GET | `/metrics` | Prometheus metrics |

```powershell
Invoke-RestMethod http://localhost:3000/pet
Invoke-RestMethod -Method Post http://localhost:3000/pet/feed
Invoke-RestMethod -Method Post http://localhost:3000/chaos/curse -ContentType 'application/json' -Body '{"seconds":30}'
```

## Run locally

```bash
npm install
npm test
npm start
```

## Run with Docker

```bash
docker compose up --build
```

This also starts Prometheus (http://localhost:9090) and Grafana (http://localhost:3001).
The image is published at `houssem252525/chaosgotchi` on Docker Hub.

## Run on Kubernetes (kind)

```bash
kind create cluster --name chaosgotchi
kubectl apply -f k8s/
kubectl port-forward svc/chaosgotchi 3000:3000
```

Leave the pet unfed and watch it die and come back: `kubectl get pods -w`.

## Pipeline

GitHub Actions (`.github/workflows/ci.yml`): tests, CodeQL (SAST), Docker build and push, then a deploy to a temporary kind cluster with an OWASP ZAP baseline scan (DAST).

## Observability

- **Metrics:** Prometheus at `/metrics` (pet vitals, generation, request duration) and a Grafana dashboard.
- **Logs:** structured JSON, one line per request, with a request ID and trace ID.
- **Tracing:** OpenTelemetry spans printed to the console (`tracing.js`).

## Security

- SAST: CodeQL on every push.
- DAST: OWASP ZAP baseline scan against the deployed service. Report in `security/`.
- The container runs as a non-root user.