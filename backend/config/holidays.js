const holidays2026 = [
  { date: '2026-01-01', name: '元旦' },
  { date: '2026-01-02', name: '元旦假期' },
  { date: '2026-01-03', name: '元旦假期' },
  { date: '2026-01-28', name: '春节' },
  { date: '2026-01-29', name: '春节假期' },
  { date: '2026-01-30', name: '春节假期' },
  { date: '2026-01-31', name: '春节假期' },
  { date: '2026-02-01', name: '春节假期' },
  { date: '2026-02-02', name: '春节假期' },
  { date: '2026-02-03', name: '春节假期' },
  { date: '2026-04-04', name: '清明节' },
  { date: '2026-04-05', name: '清明节假期' },
  { date: '2026-04-06', name: '清明节假期' },
  { date: '2026-05-01', name: '劳动节' },
  { date: '2026-05-02', name: '劳动节假期' },
  { date: '2026-05-03', name: '劳动节假期' },
  { date: '2026-05-04', name: '劳动节假期' },
  { date: '2026-05-05', name: '劳动节假期' },
  { date: '2026-06-17', name: '端午节' },
  { date: '2026-06-18', name: '端午节假期' },
  { date: '2026-06-19', name: '端午节假期' },
  { date: '2026-09-20', name: '中秋节' },
  { date: '2026-09-21', name: '中秋节假期' },
  { date: '2026-09-22', name: '中秋节假期' },
  { date: '2026-10-01', name: '国庆节' },
  { date: '2026-10-02', name: '国庆节假期' },
  { date: '2026-10-03', name: '国庆节假期' },
  { date: '2026-10-04', name: '国庆节假期' },
  { date: '2026-10-05', name: '国庆节假期' },
  { date: '2026-10-06', name: '国庆节假期' },
  { date: '2026-10-07', name: '国庆节假期' },
];

function getHolidaysByYear(year) {
  const yearStr = year.toString();
  return holidays2026.filter(h => h.date.startsWith(yearStr));
}

function isHoliday(date) {
  const dateStr = date instanceof Date ? date.toISOString().split('T')[0] : date;
  return holidays2026.some(h => h.date === dateStr);
}

module.exports = {
  holidays2026,
  getHolidaysByYear,
  isHoliday
};