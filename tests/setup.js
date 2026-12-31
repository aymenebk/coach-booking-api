const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Pas de vrais e-mails pendant les tests
jest.mock('../utils/email', () =>
  jest.fn().mockImplementation(() => ({
    sendWelcome: jest.fn().mockResolvedValue(),
    sendBookingConfirmation: jest.fn().mockResolvedValue(),
    sendCancellation: jest.fn().mockResolvedValue(),
  }))
);

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
