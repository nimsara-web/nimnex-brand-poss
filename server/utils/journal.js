const JournalEntry = require('../models/JournalEntry');

const generateEntryNo = async () => {
  const count = await JournalEntry.countDocuments();
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `JE-${y}${m}-${String(count + 1).padStart(4, '0')}`;
};

const createJournalEntry = async ({ description, reference, refType, lines, date, userId }) => {
  try {
    const entryNo = await generateEntryNo();
    return await JournalEntry.create({
      entryNo,
      date: date || new Date(),
      description,
      reference: reference || '',
      refType: refType || 'manual',
      lines,
      createdBy: userId || null,
    });
  } catch (err) {
    console.error('Journal entry error:', err);
    return null;
  }
};

module.exports = { createJournalEntry, generateEntryNo };
