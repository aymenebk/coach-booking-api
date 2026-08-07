const nodemailer = require('nodemailer');

class Email {
  constructor(user, extra = {}) {
    this.to = user.email;
    this.firstName = user.name.split(' ')[0];
    this.from = 'BookIt <noreply@bookit.io>';
    this.extra = extra; // pour passer des infos supplémentaires (ex: détails du booking)
  }

  newTransport() {
    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      auth: {
        user: process.env.EMAIL_USERNAME,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  }

  async send(subject, text) {
    const mailOptions = {
      from: this.from,
      to: this.to,
      subject,
      text,
    };

    await this.newTransport().sendMail(mailOptions);
  }

  async sendWelcome() {
    await this.send(
      'Welcome to BookIt!',
      `Hi ${this.firstName},\n\nWelcome to BookIt! We're happy to have you onboard.`
    );
  }

  async sendBookingConfirmation() {
    const { serviceName, startTime } = this.extra;
    await this.send(
      'Booking Confirmed',
      `Hi ${this.firstName},\n\nYour booking for "${serviceName}" on ${startTime} has been confirmed. See you soon!`
    );
  }

  async sendCancellation() {
    const { serviceName, startTime } = this.extra;
    await this.send(
      'Booking Cancelled',
      `Hi ${this.firstName},\n\nYour booking for "${serviceName}" on ${startTime} has been cancelled.`
    );
  }
}

module.exports = Email;