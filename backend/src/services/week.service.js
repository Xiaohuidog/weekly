const { isHoliday } = require('../../config/holidays');

function getWeekNumber(date) {
  const d = new Date(date);
  const start = new Date(d.getFullYear(), 0, 1);
  const diff = d - start;
  const oneWeek = 1000 * 60 * 60 * 24 * 7;
  return Math.ceil(diff / oneWeek);
}

function getWeekStartDate(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

function getWeekEndDate(date) {
  const start = getWeekStartDate(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 4);
  return end;
}

function getWeekRange(date) {
  const start = getWeekStartDate(date);
  const end = getWeekEndDate(date);
  
  const year = start.getFullYear();
  const weekNum = getWeekNumber(start);
  
  const startStr = formatDate(start);
  const endStr = formatDate(end);
  
  return {
    start: start,
    end: end,
    startStr: startStr,
    endStr: endStr,
    weekNumber: weekNum,
    year: year,
    label: `${year}年第${weekNum}周（${startStr}-${endStr}）`
  };
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}.${day}`;
}

function formatDateFull(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function adjustForHolidays(startDate, endDate) {
  const result = {
    start: new Date(startDate),
    end: new Date(endDate),
    excludedHolidays: []
  };
  
  let current = new Date(startDate);
  while (current <= endDate) {
    if (isHoliday(current)) {
      result.excludedHolidays.push(formatDateFull(current));
    }
    current.setDate(current.getDate() + 1);
  }
  
  return result;
}

function getPreviousWeek(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - 7);
  return getWeekRange(d);
}

function getNextWeek(date) {
  const d = new Date(date);
  d.setDate(d.getDate() + 7);
  return getWeekRange(d);
}

function getWeeksInRange(startDate, endDate) {
  const weeks = [];
  let current = getWeekStartDate(startDate);
  
  while (current <= endDate) {
    weeks.push(getWeekRange(current));
    current.setDate(current.getDate() + 7);
  }
  
  return weeks;
}

module.exports = {
  getWeekNumber,
  getWeekStartDate,
  getWeekEndDate,
  getWeekRange,
  formatDate,
  formatDateFull,
  adjustForHolidays,
  getPreviousWeek,
  getNextWeek,
  getWeeksInRange
};