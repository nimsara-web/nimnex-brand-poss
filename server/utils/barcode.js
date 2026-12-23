// EAN-13 barcode generator with valid check digit
const generateEAN13 = () => {
  // 12 random digits (first digit 2-9 for internal use)
  const first = Math.floor(Math.random() * 8) + 2;
  let digits = String(first);
  for (let i = 0; i < 11; i++) digits += Math.floor(Math.random() * 10);

  // Calculate check digit
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return digits + check;
};

module.exports = { generateEAN13 };
