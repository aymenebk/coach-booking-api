const express = require('express');
const morgan = require('morgan');
const bookingController = require('./controllers/bookingController');

const app = express();
app.set('query parser', 'extended')

const helmet = require('helmet');
const rateLimit = require('express-rate-limit');


app.use(helmet()); // sécurise les headers HTTP

const limiter = rateLimit({
  max: 100, // 100 requêtes...
  windowMs: 60 * 60 * 1000, // ...par heure...
  message: 'Too many requests from this IP, please try again in an hour',
  skip: () => process.env.NODE_ENV === 'test', // les tests envoient des centaines de requêtes
});
app.use('/api', limiter); // ...appliqué uniquement aux routes API

// Sanitize manuel compatible Express 5 (contourne le bug de req.query en lecture seule)
const sanitize = (obj) => {
  if (!obj || typeof obj !== 'object') return;
  Object.keys(obj).forEach((key) => {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      sanitize(obj[key]);
    }
  });
};

app.use((req, res, next) => {
  sanitize(req.body);
  sanitize(req.params);
  next();
});

// Middleware de logging en dev uniquement
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.post(
  '/webhook-checkout',
  express.raw({ type: 'application/json' }),
  bookingController.webhookCheckout
);

// Middleware pour parser le JSON envoyé dans le body des requêtes
app.use(express.json());

// Route de test pour vérifier que tout fonctionne
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'API is running ',
    docs: '/api-docs',
  });
});

// Documentation interactive (Swagger UI) générée depuis docs/openapi.json
const swaggerUi = require('swagger-ui-express');
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(require('./docs/openapi.json')));
const userRouter = require('./routes/userRoutes');
const serviceRouter = require('./routes/serviceRoutes');
const availabilityRouter = require('./routes/availabilityRoutes');
const globalErrorHandler = require('./controllers/errorController');
const bookingRouter = require('./routes/bookingRoutes');
const reviewRouter = require('./routes/reviewRoutes');




app.use('/api/v1/users', userRouter);
app.use('/api/v1/services', serviceRouter);
app.use('/api/v1/availabilities', availabilityRouter);
app.use('/api/v1/bookings', bookingRouter);
app.use('/api/v1/reviews', reviewRouter);

// Route inconnue : réponse JSON 404 au lieu de la page HTML par défaut d'Express
const AppError = require('./utils/appError');
app.use((req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server`, 404));
});


app.use(globalErrorHandler);

module.exports = app;

