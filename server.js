const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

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
  if (pet.health === 0) die(pet.hunger >= 80 ? 'starvation' : 'loneliness');
}

app.get('/pet', (req, res) => res.json({ ...pet, generation }));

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

app.get('/health', (req, res) => res.json({ status: 'ok' }));

if (require.main === module) {
  const port = process.env.PORT || 3000;
  setInterval(tick, parseInt(process.env.TICK_MS, 10) || 1000);
  app.listen(port, () => console.log(JSON.stringify({ event: 'started', name: pet.name, generation, port })));
}

module.exports = { app, pet, tick };