const mongoose = require('mongoose');

const availabilitySchema = new mongoose.Schema(
  {
    coach: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Availability must belong to a coach'],
    },
    startTime: {
      type: Date,
      required: [true, 'An availability must have a start time'],
    },
    endTime: {
      type: Date,
      required: [true, 'An availability must have an end time'],
      validate: {
        // "this" fait référence au document en cours de création
        validator: function (value) {
          return value > this.startTime;
        },
        message: 'End time must be after start time',
      },
    },
    status: {
      type: String,
      enum: ['available', 'booked', 'past'],
      default: 'available',
    },
  },
  {
    timestamps: true,
  }
);

const Availability = mongoose.model('Availability', availabilitySchema);

module.exports = Availability;