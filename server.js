const express = require('express');
const fs = require('fs');
const path = require('path');

const crypto = require('crypto');
const { trace } = require('@opentelemetry/api');
const log = (level, event, extra = {}) =>
  console.log(JSON.stringify({ time: new Date().toISOString(), level, event, ...extra }));

const app = express();
app.use(express.json());

const client = require('prom-client');
client.collectDefaultMetrics();
const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});
const curses = new client.Counter({ name: 'pet_curses_total', help: 'Times the pet was cursed' });

app.use((req, res, next) => {
  const end = httpDuration.startTimer();
  res.on('finish', () => end({ method: req.method, route: req.route ? req.route.path : 'other', status: res.statusCode }));
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  const span = trace.getActiveSpan();
  req.traceId = span ? span.spanContext().traceId : undefined;
  res.setHeader('X-Request-Id', req.id);
  res.on('finish', () => {
    if (['/health', '/metrics'].includes(req.path)) return; // skip probe noise
    log(res.statusCode >= 500 ? 'error' : 'info', 'request', {
      requestId: req.id, traceId: req.traceId, method: req.method, path: req.path,
      status: res.statusCode, durationMs: Date.now() - start,
    });
  });
  next();
});

let cursedUntil = 0;
const isCursed = () => Date.now() < cursedUntil;

app.use((req, res, next) => {
  if (!isCursed() || ['/health', '/metrics'].includes(req.path) || req.path.startsWith('/chaos')) return next();  setTimeout(() => {
    if (Math.random() < 0.3) return res.status(500).json({ error: 'the pet is cursed' });
    next();
  }, Math.floor(Math.random() * 2000));
});

const GEN_FILE = path.join(process.env.DATA_DIR || '.', 'generation.txt');
let generation = 1;
try { generation = parseInt(fs.readFileSync(GEN_FILE, 'utf8'), 10) + 1 || 1; } catch (e) {}
fs.writeFileSync(GEN_FILE, String(generation));

const pet = {
  name: process.env.PET_NAME || 'Blob',
  health: 100,
  hunger: 0,
  happiness: 50,
  bornAt: new Date().toISOString(),
};

const clamp = (n) => Math.max(0, Math.min(100, n));

for (const [name, key] of [['health', 'health'], ['hunger', 'hunger'], ['happiness', 'happiness']]) {
  new client.Gauge({ name: `pet_${name}`, help: `Pet ${name} (0-100)`, collect() { this.set(pet[key]); } });
}
new client.Gauge({ name: 'pet_generation', help: 'Which life the pet is on', collect() { this.set(generation); } });

function die(cause) {
  log('error', 'pet_died', { name: pet.name, generation, cause });
  process.exit(1); 
}

function tick() {
  pet.hunger = clamp(pet.hunger + 2);
  pet.happiness = clamp(pet.happiness - 1);
  if (pet.hunger >= 80) pet.health = clamp(pet.health - 3);
  if (pet.happiness === 0) pet.health = clamp(pet.health - 1);
    if (isCursed()) pet.health = clamp(pet.health - 1);
  if (pet.health === 0) die(pet.hunger >= 80 ? 'starvation' : 'loneliness');
}

app.get('/pet', (req, res) => res.json({ ...pet, generation, cursed: isCursed() }));

app.post('/pet/feed', (req, res) => {
  pet.hunger = clamp(pet.hunger - 30);
  pet.health = clamp(pet.health + 5);
  res.json({ ...pet, generation });
});

app.post('/pet/play', (req, res) => {
  pet.happiness = clamp(pet.happiness + 20);
  pet.hunger = clamp(pet.hunger + 5);
  res.json({ ...pet, generation });
});

app.post('/chaos/curse', (req, res) => {
  const seconds = Math.min(parseInt((req.body || {}).seconds, 10) || 30, 300);
  cursedUntil = Date.now() + seconds * 1000;
 log('warn', 'pet_cursed', { seconds });
  res.json({ cursed: true, seconds });
});

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.send(await client.register.metrics());
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use((err, req, res, next) => {
  const status = err.status || 500;
  log(status >= 500 ? 'error' : 'warn', 'unhandled_error', { requestId: req.id, path: req.path, message: err.message });
  res.status(status).json({ error: status >= 500 ? 'internal error' : err.message });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  setInterval(tick, parseInt(process.env.TICK_MS, 10) || 1000);
  app.listen(port, () => log('info', 'started', { name: pet.name, generation, port }));
}

module.exports = { app, pet, tick };