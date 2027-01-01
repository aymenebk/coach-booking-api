const User = require('../models/userModel');
const { app, request, signup, auth } = require('./helpers');

const body = (extra = {}) => ({
  name: 'Ali Test',
  email: 'ali@test.io',
  password: 'password123',
  passwordConfirm: 'password123',
  ...extra,
});

describe('Auth', () => {
  test('signup returns a token and never stores the password in clear', async () => {
    const res = await request(app).post('/api/v1/users/signup').send(body());
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.data.user.password).toBeUndefined();

    const stored = await User.findOne({ email: 'ali@test.io' }).select('+password');
    expect(stored.password).not.toBe('password123');
  });

  test('signup cannot create an admin', async () => {
    const res = await request(app).post('/api/v1/users/signup').send(body({ role: 'admin' }));
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
  });

  test('signup can create a coach', async () => {
    const { user } = await signup('coach');
    expect(user.role).toBe('coach');
  });

  test('invalid email gives 400, not 500', async () => {
    const res = await request(app).post('/api/v1/users/signup').send(body({ email: 'nope' }));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/valid email/);
  });

  test('duplicate email gives 400', async () => {
    await User.init(); // attend la création de l'index unique
    await request(app).post('/api/v1/users/signup').send(body());
    const res = await request(app).post('/api/v1/users/signup').send(body());
    expect(res.status).toBe(400);
  });

  test('login with the right password returns a token', async () => {
    await request(app).post('/api/v1/users/signup').send(body());
    const res = await request(app)
      .post('/api/v1/users/login')
      .send({ email: 'ali@test.io', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('login with a wrong password gives 401', async () => {
    await request(app).post('/api/v1/users/signup').send(body());
    const res = await request(app)
      .post('/api/v1/users/login')
      .send({ email: 'ali@test.io', password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  test('login without password gives 400', async () => {
    const res = await request(app).post('/api/v1/users/login').send({ email: 'ali@test.io' });
    expect(res.status).toBe(400);
  });

  test('/me needs a valid token', async () => {
    expect((await request(app).get('/api/v1/users/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/users/me').set(auth('bad.token'))).status).toBe(401);

    const { token, user } = await signup();
    const res = await request(app).get('/api/v1/users/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(user.email);
  });
});

describe('App', () => {
  test('unknown route gives a JSON 404', async () => {
    const res = await request(app).get('/api/v1/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('fail');
  });

  test('malformed JSON gives 400', async () => {
    const res = await request(app)
      .post('/api/v1/users/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
  });

  test('API docs are served', async () => {
    const res = await request(app).get('/api-docs/');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/swagger/i);
  });
});
