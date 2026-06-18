export function getWeekNumber(date) {
  const d = new Date(date);
  const start = new Date(d.getFullYear(), 0, 1);
  const diff = d - start;
  const oneWeek = 1000 * 60 * 60 * 24 * 7;
  return Math.ceil(diff / oneWeek);
}

export function getWeekStartDate(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

export function getWeekEndDate(date) {
  const start = getWeekStartDate(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 4);
  return end;
}

export function getWeekRange(date) {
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
    label: `${year}年第${weekNum}周（${startStr}-${endStr}）`,
    startFull: formatDateFull(start),
    endFull: formatDateFull(end)
  };
}

export function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1);
  const day = String(date.getDate());
  return `${month}.${day}`;
}

export function formatDateFull(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getWeekOptions() {
  const options = [];
  const today = new Date();
  
  for (let i = 0; i < 12; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i * 7);
    const week = getWeekRange(date);
    options.push({
      label: week.label,
      value: week.startFull
    });
  }
  
  return options;
}