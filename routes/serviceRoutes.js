const express = require('express');
const serviceController = require('../controllers/serviceController');
const authController = require('../controllers/authController');

const router = express.Router();

router
  .route('/')
  .get(serviceController.getAllServices)
  .post(
    authController.protect,
    authController.restrictTo('coach'),
    serviceController.createService
  );

router
  .route('/:id')
  .get(serviceController.getService)
  .patch(authController.protect, serviceController.updateService)
  .delete(authController.protect, serviceController.deleteService)

module.exports = router;