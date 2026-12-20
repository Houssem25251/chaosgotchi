const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

let cursedUntil = 0;
const isCursed = () => Date.now() < cursedUntil;

app.use((req, res, next) => {
  if (!isCursed() || req.path === '/health' || req.path.startsWith('/chaos')) return next();
  setTimeout(() => {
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

function die(cause) {
  console.log(JSON.stringify({ event: 'pet_died', name: pet.name, generation, cause }));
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
  console.log(JSON.stringify({ event: 'pet_cursed', seconds }));
  res.json({ cursed: true, seconds });
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

if (require.main === module) {
  const port = process.env.PORT || 3000;
  setInterval(tick, parseInt(process.env.TICK_MS, 10) || 1000);
  app.listen(port, () => console.log(JSON.stringify({ event: 'started', name: pet.name, generation, port })));
}

module.exports = { app, pet, tick };