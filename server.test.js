process.env.DATA_DIR = require('os').tmpdir();
const request = require('supertest');
const { app, pet, tick } = require('./server');

beforeEach(() => {
  pet.health = 100;
  pet.hunger = 0;
  pet.happiness = 50;
});

test('GET /health returns ok', async () => {
  const res = await request(app).get('/health');
  expect(res.status).toBe(200);
  expect(res.body.status).toBe('ok');
});

test('GET /pet returns the pet', async () => {
  const res = await request(app).get('/pet');
  expect(res.body).toMatchObject({ health: 100, hunger: 0, cursed: false });
});

test('feeding lowers hunger', async () => {
  pet.hunger = 50;
  const res = await request(app).post('/pet/feed');
  expect(res.body.hunger).toBe(20);
});

test('playing raises happiness', async () => {
  const res = await request(app).post('/pet/play');
  expect(res.body.happiness).toBe(70);
});

test('tick makes the pet hungrier', () => {
  tick();
  expect(pet.hunger).toBe(2);
});

// keep this one last: it curses the pet
test('curse endpoint curses the pet', async () => {
  const res = await request(app).post('/chaos/curse').send({ seconds: 1 });
  expect(res.body.cursed).toBe(true);
});

test('GET /metrics exposes prometheus metrics', async () => {
  const res = await request(app).get('/metrics');
  expect(res.status).toBe(200);
  expect(res.text).toContain('pet_health');
});