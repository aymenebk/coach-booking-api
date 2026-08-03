const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Attrape les erreurs qui ne sont pas dans une Promise (bugs de code synchrone)
process.on('uncaughtException', (err) => {
  console.log('UNCAUGHT EXCEPTION! Shutting down...');
  console.log(err.name, err.message);
  process.exit(1);
});

// Charge les variables de config.env AVANT de requérir app.js
dotenv.config({ path: './config.env' });
const app = require('./app');

// Remplace <PASSWORD> dans l'URL par le vrai mot de passe
const DB = process.env.DATABASE.replace(
  '<PASSWORD>',
  process.env.DATABASE_PASSWORD
);

mongoose.connect(DB).then(() => {
  console.log('DB connection successful!');
});

const port = process.env.PORT || 3000;
const server = app.listen(port, () => {
  console.log(`App running on port ${port}...`);
});

// Attrape les erreurs des Promises non gérées (ex: mauvais mot de passe DB)
process.on('unhandledRejection', (err) => {
  console.log('UNHANDLED REJECTION! Shutting down...');
  console.log(err.name, err.message);
  server.close(() => {
    process.exit(1);
  });
});