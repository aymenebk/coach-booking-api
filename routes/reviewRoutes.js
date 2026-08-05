const express = require('express');
const reviewController = require('../controllers/reviewController');
const authController = require('../controllers/authController');

const router = express.Router();

router.get('/service/:serviceId', reviewController.getServiceReviews);

router.use(authController.protect);

router.post('/', reviewController.createReview);
router.delete('/:id', reviewController.deleteReview);

module.exports = router;