const Booking = require('../models/bookingModel');
const Availability = require('../models/availabilityModel');
const Service = require('../models/serviceModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const Email = require('../utils/email');
const User = require('../models/userModel');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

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

    // Envoi de l'email de confirmation (ne bloque pas si ça échoue)
  try {
    const user = await User.findById(req.user.id);
    await new Email(user, {
      serviceName: service.name,
      startTime: availability.startTime,
    }).sendBookingConfirmation();
  } catch (err) {
    console.log('Error sending confirmation email:', err.message);
  }

  res.status(201).json({
    status: 'success',
    data: {
      booking: newBooking,
    },
  });
});

exports.getCheckoutSession = catchAsync(async (req, res, next) => {
  const { serviceId, availabilityId } = req.body;

  // 1) Vérifier que le service existe
  const service = await Service.findById(serviceId);
  if (!service) {
    return next(new AppError('No service found with that ID', 404));
  }

  // 2) Vérifier que le créneau existe et est toujours disponible
  const availability = await Availability.findById(availabilityId);
  if (!availability) {
    return next(new AppError('No availability found with that ID', 404));
  }

  if (availability.status !== 'available') {
    return next(
      new AppError('This slot is no longer available. Please choose another one.', 400)
    );
  }

  // 3) Créer la session de paiement Stripe
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment',
    success_url: `${req.protocol}://${req.get('host')}/api/v1/bookings/checkout-success`,
    cancel_url: `${req.protocol}://${req.get('host')}/api/v1/services/${serviceId}`,
    customer_email: req.user.email,
    client_reference_id: `${req.user.id}|${serviceId}|${availabilityId}`,
    line_items: [
      {
        price_data: {
          currency: 'eur',
          unit_amount: service.price * 100, // Stripe travaille en centimes
          product_data: {
            name: service.name,
            description: service.description,
          },
        },
        quantity: 1,
      },
    ],
  });

  // 4) Renvoyer l'URL de paiement au client
  res.status(200).json({
    status: 'success',
    session,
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
exports.webhookCheckout = async (req, res, next) => {
  const signature = req.headers['stripe-signature'];

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const [userId, serviceId, availabilityId] =
      session.client_reference_id.split('|');

    const availability = await Availability.findById(availabilityId);

    // Double vérification de sécurité : le créneau est-il toujours dispo ?
    if (!availability || availability.status !== 'available') {
      console.log('Slot no longer available, refund needed manually');
      return res.status(200).json({ received: true });
    }

    await Booking.create({
      user: userId,
      service: serviceId,
      availability: availabilityId,
      price: session.amount_total / 100,
    });

    availability.status = 'booked';
    await availability.save();
  }

  res.status(200).json({ received: true });
};