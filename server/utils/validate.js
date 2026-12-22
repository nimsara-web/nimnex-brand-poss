// Simple validation helpers to avoid extra dependencies
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isNumber = (v) => typeof v === 'number' && !isNaN(v);
const isPositiveNumber = (v) => isNumber(v) && v >= 0;
const isValidEmail = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

module.exports = { isNonEmptyString, isNumber, isPositiveNumber, isValidEmail };
