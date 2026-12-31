const Availability = require('../models/availabilityModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

exports.createAvailability = catchAsync(async (req, res, next) => {
  const newAvailability = await Availability.create({
    startTime: req.body.startTime,
    endTime: req.body.endTime,
    coach: req.user.id, // on force le coach connecté
  });

  res.status(201).json({
    status: 'success',
    data: {
      availability: newAvailability,
    },
  });
});

exports.getAllAvailabilities = catchAsync(async (req, res, next) => {
  // Permet de filtrer par coach via ?coach=<id> dans l'URL, sinon renvoie tout
  const filter = {};
  // String() : refuse les objets du type ?coach[$ne]=x (injection NoSQL)
  if (req.query.coach) filter.coach = String(req.query.coach);

  const availabilities = await Availability.find(filter);

  res.status(200).json({
    status: 'success',
    results: availabilities.length,
    data: {
      availabilities,
    },
  });
});

exports.getAvailability = catchAsync(async (req, res, next) => {
  const availability = await Availability.findById(req.params.id).populate(
    'coach',
    'name email'
  );

  if (!availability) {
    return next(new AppError('No availability found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      availability,
    },
  });
});

exports.updateAvailability = catchAsync(async (req, res, next) => {
  const availability = await Availability.findById(req.params.id);

  if (!availability) {
    return next(new AppError('No availability found with that ID', 404));
  }

  if (availability.coach.toString() !== req.user.id) {
    return next(
      new AppError('You can only update your own availabilities', 403)
    );
  }

  // On empêche de modifier un créneau déjà réservé
  if (availability.status === 'booked') {
    return next(
      new AppError('Cannot modify an availability that is already booked', 400)
    );
  }

  // Seuls les horaires sont modifiables (jamais coach ni status depuis le body).
  // save() plutôt que findByIdAndUpdate : le validateur endTime > startTime a besoin du document.
  if (req.body.startTime !== undefined) availability.startTime = req.body.startTime;
  if (req.body.endTime !== undefined) availability.endTime = req.body.endTime;
  await availability.save();

  res.status(200).json({
    status: 'success',
    data: {
      availability,
    },
  });
});

exports.deleteAvailability = catchAsync(async (req, res, next) => {
  const availability = await Availability.findById(req.params.id);

  if (!availability) {
    return next(new AppError('No availability found with that ID', 404));
  }

  if (availability.coach.toString() !== req.user.id) {
    return next(
      new AppError('You can only delete your own availabilities', 403)
    );
  }

  if (availability.status === 'booked') {
    return next(
      new AppError('Cannot delete an availability that is already booked', 400)
    );
  }

  await Availability.findByIdAndDelete(req.params.id);

  res.status(204).json({
    status: 'success',
    data: null,
  });
});