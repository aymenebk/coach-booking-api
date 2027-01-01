const Review = require('../models/reviewModel');
const Booking = require('../models/bookingModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

exports.createReview = catchAsync(async (req, res, next) => {
  const { serviceId, review, rating } = req.body;

  // Vérifier qu'il existe bien une réservation "completed" pour ce user + ce service
  const completedBooking = await Booking.findOne({
    user: req.user.id,
    service: serviceId,
    status: 'completed',
  });

  if (!completedBooking) {
    return next(
      new AppError(
        'You can only review a service after completing a booking for it',
        403
      )
    );
  }

  const newReview = await Review.create({
    review,
    rating,
    user: req.user.id,
    service: serviceId,
  });

  res.status(201).json({
    status: 'success',
    data: {
      review: newReview,
    },
  });
});

exports.getServiceReviews = catchAsync(async (req, res, next) => {
  const reviews = await Review.find({ service: req.params.serviceId }).populate(
    'user',
    'name photo'
  );

  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data: {
      reviews,
    },
  });
});

exports.deleteReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new AppError('No review found with that ID', 404));
  }

  if (review.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(new AppError('You can only delete your own reviews', 403));
  }

  await Review.findByIdAndDelete(req.params.id);
  await Review.calcAverageRatings(review.service);

  res.status(204).json({
    status: 'success',
    data: null,
  });
});