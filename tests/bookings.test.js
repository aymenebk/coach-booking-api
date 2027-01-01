const Availability = require('../models/availabilityModel');
const Booking = require('../models/bookingModel');
const Service = require('../models/serviceModel');
const { app, request, signup, auth, createService, createSlot } = require('./helpers');

const book = (token, service, slot) =>
  request(app)
    .post('/api/v1/bookings')
    .set(auth(token))
    .send({ serviceId: service._id, availabilityId: slot._id });

describe('Bookings', () => {
  let coach;
  let client;
  let service;

  beforeEach(async () => {
    coach = await signup('coach');
    client = await signup('user');
    service = await createService(coach.token);
  });

  test('booking a free slot marks it as booked', async () => {
    const slot = await createSlot(coach.token);
    const res = await book(client.token, service, slot);

    expect(res.status).toBe(201);
    expect(res.body.data.booking.price).toBe(40);
    expect((await Availability.findById(slot._id)).status).toBe('booked');
  });

  test('a slot cannot be booked twice', async () => {
    const slot = await createSlot(coach.token);
    const other = await signup('user');

    expect((await book(client.token, service, slot)).status).toBe(201);
    expect((await book(other.token, service, slot)).status).toBe(400);
  });

  test('simultaneous requests: only one booking wins', async () => {
    const slot = await createSlot(coach.token);
    const clients = await Promise.all([1, 2, 3, 4, 5].map(() => signup('user')));

    const results = await Promise.all(clients.map((c) => book(c.token, service, slot)));

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await Booking.countDocuments({ availability: slot._id })).toBe(1);
  });

  test("cannot book a service on another coach's slot", async () => {
    const otherCoach = await signup('coach');
    const otherSlot = await createSlot(otherCoach.token);

    const res = await book(client.token, service, otherSlot);
    expect(res.status).toBe(400);
  });

  test('cannot book a slot in the past', async () => {
    const slot = await createSlot(coach.token, -2);
    expect((await book(client.token, service, slot)).status).toBe(400);
  });

  test('unknown service or slot gives 404', async () => {
    const slot = await createSlot(coach.token);
    const res = await book(client.token, { _id: '507f1f77bcf86cd799439011' }, slot);
    expect(res.status).toBe(404);
  });

  test('my-bookings lists only my bookings', async () => {
    const slot = await createSlot(coach.token);
    await book(client.token, service, slot);
    const other = await signup('user');

    const mine = await request(app).get('/api/v1/bookings/my-bookings').set(auth(client.token));
    const theirs = await request(app).get('/api/v1/bookings/my-bookings').set(auth(other.token));
    expect(mine.body.results).toBe(1);
    expect(theirs.body.results).toBe(0);
  });

  describe('cancel', () => {
    const cancel = (token, id) =>
      request(app).patch(`/api/v1/bookings/${id}/cancel`).set(auth(token));

    test('cancelling more than 24 h before frees the slot', async () => {
      const slot = await createSlot(coach.token, 48);
      const { body } = await book(client.token, service, slot);

      const res = await cancel(client.token, body.data.booking._id);
      expect(res.status).toBe(200);
      expect(res.body.data.booking.status).toBe('cancelled');
      expect((await Availability.findById(slot._id)).status).toBe('available');
    });

    test("cancelling twice does not free someone else's booking", async () => {
      const slot = await createSlot(coach.token, 48);
      const first = await book(client.token, service, slot);
      await cancel(client.token, first.body.data.booking._id);

      const other = await signup('user');
      expect((await book(other.token, service, slot)).status).toBe(201);

      const again = await cancel(client.token, first.body.data.booking._id);
      expect(again.status).toBe(400);
      expect((await Availability.findById(slot._id)).status).toBe('booked');
    });

    test('cannot cancel less than 24 h before', async () => {
      const slot = await createSlot(coach.token, 2);
      const { body } = await book(client.token, service, slot);
      expect((await cancel(client.token, body.data.booking._id)).status).toBe(400);
    });

    test("cannot cancel someone else's booking", async () => {
      const slot = await createSlot(coach.token, 48);
      const { body } = await book(client.token, service, slot);
      const other = await signup('user');
      expect((await cancel(other.token, body.data.booking._id)).status).toBe(403);
    });
  });
});

describe('Reviews', () => {
  test('review needs a completed booking, and updates the average', async () => {
    const coach = await signup('coach');
    const client = await signup('user');
    const service = await createService(coach.token);
    const slot = await createSlot(coach.token);
    const { body } = await book(client.token, service, slot);

    const review = (rating) =>
      request(app)
        .post('/api/v1/reviews')
        .set(auth(client.token))
        .send({ serviceId: service._id, review: 'Great', rating });

    expect((await review(4)).status).toBe(403);

    await Booking.findByIdAndUpdate(body.data.booking._id, { status: 'completed' });
    const created = await review(3);
    expect(created.status).toBe(201);

    let stored = await Service.findById(service._id);
    expect(stored.ratingsAverage).toBe(3);
    expect(stored.ratingsQuantity).toBe(1);

    const del = await request(app)
      .delete(`/api/v1/reviews/${created.body.data.review._id}`)
      .set(auth(client.token));
    expect(del.status).toBe(204);

    stored = await Service.findById(service._id);
    expect(stored.ratingsQuantity).toBe(0);
  });
});
