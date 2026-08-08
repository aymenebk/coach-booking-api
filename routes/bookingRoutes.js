const express = require('express');
const bookingController = require('../controllers/bookingController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect); // toutes les routes booking nécessitent d'être connecté
router.post('/checkout-session', bookingController.getCheckoutSession);
router.post('/', bookingController.createBooking);
router.get('/my-bookings', bookingController.getMyBookings);
router.patch('/:id/cancel', bookingController.cancelBooking);

module.exports = router;