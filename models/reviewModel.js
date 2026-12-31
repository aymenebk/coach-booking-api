const mongoose = require('mongoose');
const Service = require('./serviceModel');

const reviewSchema = new mongoose.Schema(
  {
    review: {
      type: String,
      required: [true, 'Review cannot be empty'],
      trim: true,
    },
    rating: {
      type: Number,
      required: [true, 'Review must have a rating'],
      min: 1,
      max: 5,
    },
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Review must belong to a user'],
    },
    service: {
      type: mongoose.Schema.ObjectId,
      ref: 'Service',
      required: [true, 'Review must belong to a service'],
    },
  },
  {
    timestamps: true,
  }
);

// Un utilisateur ne peut laisser qu'un seul avis par service
reviewSchema.index({ service: 1, user: 1 }, { unique: true });

// Méthode statique : recalcule la moyenne et le nombre d'avis pour un service
reviewSchema.statics.calcAverageRatings = async function (serviceId) {
  const stats = await this.aggregate([
    { $match: { service: serviceId } },
    {
      $group: {
        _id: '$service',
        nRating: { $sum: 1 },
        avgRating: { $avg: '$rating' },
      },
    },
  ]);

  if (stats.length > 0) {
    await Service.findByIdAndUpdate(serviceId, {
      ratingsQuantity: stats[0].nRating,
      ratingsAverage: stats[0].avgRating,
    });
  } else {
    // Aucun avis restant → on remet les valeurs par défaut
    await Service.findByIdAndUpdate(serviceId, {
      ratingsQuantity: 0,
      ratingsAverage: 4.5,
    });
  }
};

// Après chaque sauvegarde d'un avis, on recalcule la moyenne du service concerné
reviewSchema.post('save', async function () {
  // "this.constructor" pointe vers le modèle Review lui-même
  await this.constructor.calcAverageRatings(this.service);
});

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;