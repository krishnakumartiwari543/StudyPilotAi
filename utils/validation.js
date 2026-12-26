const mongoose = require('mongoose');

function isNonEmptyString(value, maxLength = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength;
}

function isOptionalString(value, maxLength = 500) {
  return value === undefined || (typeof value === 'string' && value.length <= maxLength);
}

function isValidEmail(value, maxLength = 254) {
  if (typeof value !== 'string') return false;
  const email = value.trim();
  return email.length > 0 &&
    email.length <= maxLength &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function isValidTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.isValidObjectId(value);
}

function isIntegerInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

module.exports = {
  isNonEmptyString,
  isOptionalString,
  isValidEmail,
  isValidDate,
  isValidTime,
  isValidObjectId,
  isIntegerInRange
};
