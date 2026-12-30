export const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const hotelCalendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit'
});
export const today = (now = new Date()) => hotelCalendar.format(now);
export function nights(start, end) { return Math.round((Date.parse(end) - Date.parse(start)) / 86400000); }
export function validateDates(start, end) {
  if (!start || !end || start < today() || !(nights(start, end) >= 1 && nights(start, end) <= 30)) throw new Error('Выберите даты: заезд не раньше сегодня, длительность — от 1 до 30 ночей.');
}
export const money = value => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(value ?? 0) + ' ₽';
export const date = value => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value + 'T12:00:00'));
export const statusName = {
  PENDING: 'Временный резерв',
  REQUESTED: 'Ожидает подтверждения',
  APPROVED: 'Подтверждено',
  ACTIVE: 'Период проживания',
  COMPLETED: 'Завершено',
  CANCELED: 'Отменено',
  FREE: 'Временный резерв истёк'
};
