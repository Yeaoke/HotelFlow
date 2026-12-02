// По умолчанию сайт и API доступны по одному адресу.
window.HOTELFLOW_CONFIG = {
  apiUrl: window.location.origin,
  // Опубликованное пользовательское соглашение: HTTPS-ссылка или путь к файлу.
  // Пока ссылка не задана, уведомление ведёт к правилам бронирования (#/guide).
  agreementUrl: '/agreement.html',
  // Измените версию, чтобы снова показать уведомление после обновления документа.
  agreementVersion: '2026-11-05.1',
  operator: { name: '', details: '', email: '' }
};
