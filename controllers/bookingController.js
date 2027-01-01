const Booking = require('../models/bookingModel');
const Availability = require('../models/availabilityModel');
const Service = require('../models/serviceModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const Email = require('../utils/email');
const User = require('../models/userModel');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Vérifie que le service et le créneau existent, vont ensemble et que le créneau est réservable
const findBookableSlot = async (serviceId, availabilityId) => {
  const service = await Service.findById(serviceId);
  if (!service) throw new AppError('No service found with that ID', 404);

  const availability = await Availability.findById(availabilityId);
  if (!availability) {
    throw new AppError('No availability found with that ID', 404);
  }

  // Empêche de réserver le service d'un coach sur le créneau d'un autre coach
  if (!availability.coach.equals(service.coach)) {
    throw new AppError(
      'This slot does not belong to the coach of this service',
      400
    );
  }

  if (availability.status !== 'available' || availability.startTime <= Date.now()) {
    throw new AppError(
      'This slot is no longer available. Please choose another one.',
      400
    );
  }

  return { service, availability };
};

// Passe le créneau à "booked" en une seule opération atomique :
// si deux clients réservent en même temps, un seul obtient le créneau
const claimSlot = (availabilityId) =>
  Availability.findOneAndUpdate(
    { _id: availabilityId, status: 'available' },
    { status: 'booked' },
    { returnDocument: 'after' }
  );

const releaseSlot = (availabilityId) =>
  Availability.updateOne(
    { _id: availabilityId, status: 'booked' },
    { status: 'available' }
  );

// Réserve le créneau puis crée la réservation ; libère le créneau si la création échoue
const bookSlot = async ({ userId, serviceId, availabilityId, price }) => {
  const claimed = await claimSlot(availabilityId);
  if (!claimed) return null;

  try {
    const booking = await Booking.create({
      user: userId,
      service: serviceId,
      availability: availabilityId,
      price,
    });
    return { booking, availability: claimed };
  } catch (err) {
    await releaseSlot(availabilityId);
    throw err;
  }
};

exports.createBooking = catchAsync(async (req, res, next) => {
  const { serviceId, availabilityId } = req.body;
  const { service } = await findBookableSlot(serviceId, availabilityId);

  const result = await bookSlot({
    userId: req.user.id,
    serviceId,
    availabilityId,
    price: service.price,
  });
  if (!result) {
    return next(
      new AppError('This slot is no longer available. Please choose another one.', 400)
    );
  }

  // Envoi de l'email de confirmation (ne bloque pas si ça échoue)
  try {
    const user = await User.findById(req.user.id);
    await new Email(user, {
      serviceName: service.name,
      startTime: result.availability.startTime,
    }).sendBookingConfirmation();
  } catch (err) {
    console.log('Error sending confirmation email:', err.message);
  }

  res.status(201).json({
    status: 'success',
    data: {
      booking: result.booking,
    },
  });
});

exports.getCheckoutSession = catchAsync(async (req, res, next) => {
  const { serviceId, availabilityId } = req.body;
  const { service } = await findBookableSlot(serviceId, availabilityId);

  // Créer la session de paiement Stripe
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
          unit_amount: Math.round(service.price * 100), // Stripe travaille en centimes
          product_data: {
            name: service.name,
            description: service.description,
          },
        },
        quantity: 1,
      },
    ],
  });

  // Renvoyer l'URL de paiement au client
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

  // Atomique : une réservation déjà annulée ne peut pas libérer le créneau une 2e fois
  // (sinon elle libérerait le créneau d'un autre client qui l'a réservé entre-temps)
  const cancelled = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'confirmed' },
    { status: 'cancelled' },
    { returnDocument: 'after' }
  );
  if (!cancelled) {
    return next(new AppError('Only a confirmed booking can be cancelled', 400));
  }

  // Libérer le créneau pour qu'un autre client puisse réserver
  await releaseSlot(booking.availability._id);

  res.status(200).json({
    status: 'success',
    data: {
      booking: cancelled,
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

    const result = await bookSlot({
      userId,
      serviceId,
      availabilityId,
      price: session.amount_total / 100,
    });

    // Le créneau a été pris entre le paiement et le webhook
    if (!result) {
      console.log('Slot no longer available, refund needed manually');
    }
  }

  res.status(200).json({ received: true });
};
