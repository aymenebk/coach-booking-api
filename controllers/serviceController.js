const Service = require('../models/serviceModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const APIFeatures = require('../utils/apiFeatures');

exports.createService = catchAsync(async (req, res, next) => {
  const newService = await Service.create({
    name: req.body.name,
    description: req.body.description,
    price: req.body.price,
    duration: req.body.duration,
    category: req.body.category,
    coach: req.user.id, // on force le coach connecté, jamais depuis req.body
  });

  res.status(201).json({
    status: 'success',
    data: {
      service: newService,
    },
  });
});


exports.getAllServices = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(Service.find(), req.query)
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const services = await features.query;

  res.status(200).json({
    status: 'success',
    results: services.length,
    data: {
      services,
    },
  });
});

exports.getService = catchAsync(async (req, res, next) => {
  const service = await Service.findById(req.params.id).populate(
    'coach',
    'name email'
  );

  if (!service) {
    return next(new AppError('No service found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      service,
    },
  });
});

exports.updateService = catchAsync(async (req, res, next) => {
  const service = await Service.findById(req.params.id);

  if (!service) {
    return next(new AppError('No service found with that ID', 404));
  }

  // Vérifier que le coach connecté est bien le propriétaire du service
  if (service.coach.toString() !== req.user.id) {
    return next(
      new AppError('You can only update your own services', 403)
    );
  }

  // Liste blanche : jamais coach ni les notes depuis le body
  ['name', 'description', 'price', 'duration', 'category'].forEach((field) => {
    if (req.body[field] !== undefined) service[field] = req.body[field];
  });
  await service.save();

  res.status(200).json({
    status: 'success',
    data: {
      service,
    },
  });
});

exports.deleteService = catchAsync(async (req, res, next) => {
  const service = await Service.findById(req.params.id);

  if (!service) {
    return next(new AppError('No service found with that ID', 404));
  }

  if (service.coach.toString() !== req.user.id) {
    return next(
      new AppError('You can only delete your own services', 403)
    );
  }

  await Service.findByIdAndDelete(req.params.id);

  res.status(204).json({
    status: 'success',
    data: null,
  });
});