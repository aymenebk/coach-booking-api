const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please tell us your name'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Please provide your email'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email'],
  },
  photo: {
    type: String,
    default: 'default.jpg',
  },
  role: {
    type: String,
    enum: ['user', 'coach', 'admin'],
    default: 'user',
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: 8,
    select: false,
  },
  passwordConfirm: {
    type: String,
    required: [true, 'Please confirm your password'],
    validate: {
      // Ne fonctionne que sur .create() ou .save() !
      validator: function (el) {
        return el === this.password;
      },
      message: 'Passwords are not the same!',
    },
  },
  active: {
    type: Boolean,
    default: true,
    select: false,
  },
});

userSchema.pre('save', async function () {
  // Ne hash le mot de passe que s'il a été modifié (évite de re-hasher à chaque update non lié au password)
  if (!this.isModified('password')) return;

  // Hash avec un coût de 12 (plus le nombre est élevé, plus c'est sécurisé mais lent)
  this.password = await bcrypt.hash(this.password, 12);

  // On n'a plus besoin de passwordConfirm, on ne veut pas le sauvegarder en base
  this.passwordConfirm = undefined;
});

const User = mongoose.model('User', userSchema);

module.exports = User;