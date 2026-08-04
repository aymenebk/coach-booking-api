const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'A service must have a name'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'A service must have a description'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'A service must have a price'],
      min: [0, 'Price must be a positive number'],
    },
    duration: {
      type: Number,
      required: [true, 'A service must have a duration in minutes'],
      min: [1, 'Duration must be at least 1 minute'],
    },
    category: {
      type: String,
      required: [true, 'A service must have a category'],
      enum: {
        values: ['musculation', 'cardio', 'yoga', 'nutrition', 'other'],
        message: 'Category is not supported',
      },
    },
    coach: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Service must belong to a coach'],
    },
    ratingsAverage: {
      type: Number,
      default: 4.5,
      min: [1, 'Rating must be above 1.0'],
      max: [5, 'Rating must be below 5.0'],
    },
    ratingsQuantity: {
      type: Number,
      default: 0,
    },
    active: {
      type: Boolean,
      default: true,
      select: false,
    },
  },
  {
    timestamps: true, // ajoute automatiquement createdAt et updatedAt
  }
);

const Service = mongoose.model('Service', serviceSchema);

module.exports = Service;