const { app, request, signup, auth, hoursFromNow, createService, createSlot } = require('./helpers');

describe('Services', () => {
  test('a coach can create a service, a client cannot', async () => {
    const coach = await signup('coach');
    const client = await signup('user');

    const service = await createService(coach.token);
    expect(service.coach).toBe(coach.user._id);

    const res = await request(app)
      .post('/api/v1/services')
      .set(auth(client.token))
      .send({ name: 'x', description: 'x', price: 1, duration: 1, category: 'yoga' });
    expect(res.status).toBe(403);
  });

  test('list supports filters, sort and pagination', async () => {
    const coach = await signup('coach');
    await createService(coach.token, { name: 'Cheap', price: 10 });
    await createService(coach.token, { name: 'Mid', price: 40 });
    await createService(coach.token, { name: 'Expensive', price: 90 });

    const res = await request(app).get('/api/v1/services?price[gte]=30&sort=price');
    expect(res.status).toBe(200);
    expect(res.body.data.services.map((s) => s.name)).toEqual(['Mid', 'Expensive']);

    const page = await request(app).get('/api/v1/services?sort=price&limit=1&page=2');
    expect(page.body.data.services.map((s) => s.name)).toEqual(['Mid']);
  });

  test('raw Mongo operators in the query string are ignored', async () => {
    const coach = await signup('coach');
    await createService(coach.token);

    const res = await request(app).get('/api/v1/services?name[$ne]=nothing');
    // Avant la correction : 200 avec tous les services. L'opérateur retiré, "name: {}" est refusé.
    expect(res.status).toBe(400);
  });

  test('only the owner can update, and cannot change coach or ratings', async () => {
    const owner = await signup('coach');
    const other = await signup('coach');
    const service = await createService(owner.token);

    const forbidden = await request(app)
      .patch(`/api/v1/services/${service._id}`)
      .set(auth(other.token))
      .send({ price: 1 });
    expect(forbidden.status).toBe(403);

    const res = await request(app)
      .patch(`/api/v1/services/${service._id}`)
      .set(auth(owner.token))
      .send({ price: 55, coach: other.user._id, ratingsAverage: 5, ratingsQuantity: 999 });
    expect(res.status).toBe(200);
    expect(res.body.data.service.price).toBe(55);
    expect(res.body.data.service.coach).toBe(owner.user._id);
    expect(res.body.data.service.ratingsQuantity).toBe(0);
  });

  test('invalid id gives 400, missing id gives 404', async () => {
    expect((await request(app).get('/api/v1/services/not-an-id')).status).toBe(400);
    expect((await request(app).get('/api/v1/services/507f1f77bcf86cd799439011')).status).toBe(404);
  });
});

describe('Availabilities', () => {
  test('the owner can change the end time of a free slot', async () => {
    const coach = await signup('coach');
    const slot = await createSlot(coach.token, 48);

    const res = await request(app)
      .patch(`/api/v1/availabilities/${slot._id}`)
      .set(auth(coach.token))
      .send({ endTime: hoursFromNow(50) });
    expect(res.status).toBe(200);
  });

  test('end time before start time gives 400', async () => {
    const coach = await signup('coach');
    const res = await request(app)
      .post('/api/v1/availabilities')
      .set(auth(coach.token))
      .send({ startTime: hoursFromNow(10), endTime: hoursFromNow(9) });
    expect(res.status).toBe(400);
  });

  test('a coach cannot reassign or mark a slot as booked through PATCH', async () => {
    const coach = await signup('coach');
    const other = await signup('coach');
    const slot = await createSlot(coach.token);

    const res = await request(app)
      .patch(`/api/v1/availabilities/${slot._id}`)
      .set(auth(coach.token))
      .send({ coach: other.user._id, status: 'booked' });
    expect(res.status).toBe(200);
    expect(res.body.data.availability.coach).toBe(coach.user._id);
    expect(res.body.data.availability.status).toBe('available');
  });
});
