const express = require('express');
const morgan = require('morgan');

const app = express();

// Middleware de logging en dev uniquement
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Middleware pour parser le JSON envoyé dans le body des requêtes
app.use(express.json());

// Route de test pour vérifier que tout fonctionne
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'API is running ',
  });
});
const userRouter = require('./routes/userRoutes');
const serviceRouter = require('./routes/serviceRoutes');
const availabilityRouter = require('./routes/availabilityRoutes');
const globalErrorHandler = require('./controllers/errorController');

app.use('/api/v1/users', userRouter);
app.use('/api/v1/services', serviceRouter);
app.use('/api/v1/availabilities', availabilityRouter);

app.use(globalErrorHandler);

module.exports = app;

