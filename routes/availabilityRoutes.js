const express = require('express');
const availabilityController = require('../controllers/availabilityController');
const authController = require('../controllers/authController');

const router = express.Router();

router
  .route('/')
  .get(availabilityController.getAllAvailabilities)
  .post(
    authController.protect,
    authController.restrictTo('coach'),
    availabilityController.createAvailability
  );

router
  .route('/:id')
  .get(availabilityController.getAvailability)
  .patch(authController.protect, availabilityController.updateAvailability)
  .delete(authController.protect, availabilityController.deleteAvailability);

module.exports = router;