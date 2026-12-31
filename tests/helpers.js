const request = require('supertest');
const app = require('../app');

let counter = 0;

// Crée un compte via l'API et renvoie { token, user }
const signup = async (role = 'user') => {
  counter += 1;
  const res = await request(app)
    .post('/api/v1/users/signup')
    .send({
      name: `Test ${role} ${counter}`,
      email: `${role}${counter}@test.io`,
      password: 'password123',
      passwordConfirm: 'password123',
      role,
    });
  if (res.status !== 201) throw new Error(`signup failed: ${res.text}`);
  return { token: res.body.token, user: res.body.data.user };
};

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const hoursFromNow = (h) => new Date(Date.now() + h * 60 * 60 * 1000);

const createService = async (coachToken, overrides = {}) => {
  const res = await request(app)
    .post('/api/v1/services')
    .set(auth(coachToken))
    .send({
      name: 'Personal training',
      description: 'One-on-one session',
      price: 40,
      duration: 60,
      category: 'musculation',
      ...overrides,
    });
  if (res.status !== 201) throw new Error(`service failed: ${res.text}`);
  return res.body.data.service;
};

const createSlot = async (coachToken, startInHours = 48) => {
  const res = await request(app)
    .post('/api/v1/availabilities')
    .set(auth(coachToken))
    .send({
      startTime: hoursFromNow(startInHours),
      endTime: hoursFromNow(startInHours + 1),
    });
  if (res.status !== 201) throw new Error(`slot failed: ${res.text}`);
  return res.body.data.availability;
};

module.exports = { app, request, signup, auth, hoursFromNow, createService, createSlot };
