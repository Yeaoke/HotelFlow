// This is a dismissible information notice, not a record of legal consent.
export function agreementLink(value, base = location.href) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function initAgreementNotice(config = {}, storage = localStorage) {
  const version = String(config.agreementVersion || '1');
  const storageKey = 'hotelflow.agreement-notice';
  const notice = document.createElement('aside');
  notice.className = 'agreement-notice';
  notice.hidden = true;
  notice.setAttribute('role', 'region');
  notice.setAttribute('aria-labelledby', 'agreement-notice-title');

  const close = document.createElement('button');
  close.className = 'agreement-notice-close';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Закрыть уведомление о соглашении');

  const title = document.createElement('h2');
  title.id = 'agreement-notice-title';
  title.textContent = 'Пользовательское соглашение';

  const description = document.createElement('p');
  const link = agreementLink(config.agreementUrl);
  description.textContent = link
    ? 'Перед бронированием, пожалуйста, ознакомьтесь с пользовательским соглашением сервиса HotelFlow.'
    : 'Перед бронированием, пожалуйста, ознакомьтесь с правилами проживания и использования сервиса HotelFlow.';

  const actions = document.createElement('div');
  actions.className = 'agreement-notice-actions';
  const read = document.createElement('a');
  read.href = link || '#/guide';
  read.textContent = link ? 'Ознакомиться ↗' : 'Правила бронирования ↗';
  read.className = 'text-button';
  if (link) { read.target = '_blank'; read.rel = 'noopener noreferrer'; }
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'button small';
  dismiss.textContent = 'Понятно';

  function hide() {
    notice.hidden = true;
    try { storage.setItem(storageKey, version); } catch { /* Still dismiss for this visit. */ }
  }
  close.addEventListener('click', hide);
  dismiss.addEventListener('click', hide);
  actions.append(read, dismiss);
  notice.append(close, title, description, actions);
  document.body.append(notice);

  document.getElementById('agreement-notice-open')?.addEventListener('click', () => {
    notice.hidden = false;
    close.focus();
  });
  try { notice.hidden = storage.getItem(storageKey) === version; }
  catch { notice.hidden = false; }
  return notice;
}

if (typeof document !== 'undefined') initAgreementNotice(window.HOTELFLOW_CONFIG || {});
