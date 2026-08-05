const Booking = require('../models/bookingModel');
const Availability = require('../models/availabilityModel');
const Service = require('../models/serviceModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

exports.createBooking = catchAsync(async (req, res, next) => {
  const { serviceId, availabilityId } = req.body;

  // 1) Vérifier que le service existe
  const service = await Service.findById(serviceId);
  if (!service) {
    return next(new AppError('No service found with that ID', 404));
  }

  // 2) Vérifier que le créneau existe ET est toujours disponible
  const availability = await Availability.findById(availabilityId);
  if (!availability) {
    return next(new AppError('No availability found with that ID', 404));
  }

  if (availability.status !== 'available') {
    return next(
      new AppError('This slot is no longer available. Please choose another one.', 400)
    );
  }

  // 3) Créer la réservation
  const newBooking = await Booking.create({
    user: req.user.id,
    service: serviceId,
    availability: availabilityId,
    price: service.price,
  });

  // 4) Marquer le créneau comme réservé (empêche un autre client de le prendre)
  availability.status = 'booked';
  await availability.save();

  res.status(201).json({
    status: 'success',
    data: {
      booking: newBooking,
    },
  });
});

exports.getMyBookings = catchAsync(async (req, res, next) => {
  const bookings = await Booking.find({ user: req.user.id })
    .populate('service', 'name price duration')
    .populate('availability', 'startTime endTime');

  res.status(200).json({
    status: 'success',
    results: bookings.length,
    data: {
      bookings,
    },
  });
});

exports.cancelBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id).populate(
    'availability'
  );

  if (!booking) {
    return next(new AppError('No booking found with that ID', 404));
  }

  // Vérifier que c'est bien le client propriétaire de cette réservation
  if (booking.user.toString() !== req.user.id) {
    return next(new AppError('You can only cancel your own bookings', 403));
  }

  // Règle métier : pas d'annulation si moins de 24h avant le rendez-vous
  const hoursUntilBooking =
    (booking.availability.startTime - Date.now()) / (1000 * 60 * 60);

  if (hoursUntilBooking < 24) {
    return next(
      new AppError('Cannot cancel less than 24h before the appointment', 400)
    );
  }

  booking.status = 'cancelled';
  await booking.save();

  // Libérer le créneau pour qu'un autre client puisse réserver
  booking.availability.status = 'available';
  await booking.availability.save();

  res.status(200).json({
    status: 'success',
    data: {
      booking,
    },
  });
});