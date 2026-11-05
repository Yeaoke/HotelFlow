import { createClient } from './api.js';
import { categories, canManage, roomPayload } from './hotel.js';
const hotelConfig = window.HOTELFLOW_CONFIG || {};
const isManager = () => canManage(user, hotelConfig);
import { esc as e, today, nights, validateDates, money, date, statusName } from './utils.js';

const $ = selector => document.querySelector(selector);
const main = $('#main'), modal = $('#modal');
const baseUrl = (localStorage.getItem('hotelflow.apiUrl') || window.HOTELFLOW_CONFIG?.apiUrl || 'http://localhost:8080').replace(/\/$/, '');
let user = null, page = 0, rooms = [], trips = [], routeVersion = 0, query = {}, pageCount = 0, dialogVersion = 0;
const api = createClient({ baseUrl, storage: sessionStorage, onSessionLost: () => { user = null; account(); toast('Сессия завершена. Войдите снова.'); } });
const icons = { arrow: '↗', wifi: '⌁', kitchen: '♧', tv: '▣', air: '❋' };
const field = (label, name, type = 'text', value = '', attrs = '') => `<label>${label}<input name="${name}" type="${type}" value="${e(value)}" ${attrs}></label>`;
const amenities = room => [['hasInternet','Интернет','wifi'],['hasWifi','Wi-Fi','wifi'],['hasKitchen','Мини-кухня','kitchen'],['hasTV','Телевизор','tv'],['hasAirCon','Кондиционер','air']].filter(([key]) => room[key]).map(([,label,icon]) => `<span><i aria-hidden="true">${icons[icon]}</i>${label}</span>`).join('');
const scene = (room, big = false) => `<div class="scene scene-${String(room.id).charCodeAt(0) % 3} ${big ? 'scene-big' : ''}" aria-label="Иллюстрация гостиничного номера" role="img"><div class="sun"></div><div class="window"></div><div class="painting"></div><div class="lamp"></div><div class="bed-head"></div><div class="hotel-bed"><span></span><span></span></div><div class="table"></div><div class="plant"></div><span class="scene-note">Иллюстрация</span></div>`;

function toast(message) { const box = $('#toast'); box.textContent = message; box.classList.add('visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => box.classList.remove('visible'), 6000); }
function account() {
  $('#account').innerHTML = user ? `${isManager() ? '<a class="text-button host" href="#/staff">Номерной фонд</a>' : ''}<a class="avatar-link" href="#/profile"><span class="avatar">${e((user.firstname || user.username || 'Я')[0].toUpperCase())}</span><span>${e(user.firstname || user.username)}</span></a>` : '<button class="text-button host" data-action="register">Регистрация</button><button class="button small" data-action="login">Личный кабинет <span aria-hidden="true">↗</span></button>';
}

function dialog(title, content, wide = false) {
  dialogVersion++;
  modal.classList.toggle('wide', wide);
  $('#modal-content').innerHTML = `<div class="dialog-head"><h2 id="modal-title">${title}</h2><button class="icon-button" data-action="close" aria-label="Закрыть">×</button></div>${content}`;
  if (!modal.open) modal.showModal();
}
function errorBlock(error, retry = '') { return `<div class="empty error"><span class="empty-icon">!</span><h3>Не удалось загрузить данные</h3><p>${e(error.message)}</p>${retry ? `<button class="button" data-action="${retry}">Попробовать снова</button>` : ''}</div>`; }
function loading() { return `<div class="loading" role="status"><span class="spinner"></span>Загружаем…</div>`; }
function requireUser(next) { if (user) return true; authDialog('login', next); return false; }
async function submit(form, fn) {
  const buttons = [...form.querySelectorAll('button')];
  buttons.forEach(b => b.disabled = true);
  const error = form.querySelector('.form-error'); if (error) error.textContent = '';
  try { await fn(Object.fromEntries(new FormData(form))); }
  catch (err) { if (error && error.isConnected) error.textContent = err.message; else toast(err.message); }
  finally { buttons.forEach(b => b.disabled = false); }
}

function authDialog(mode = 'login', next, username = '') {
  const titles = { login: 'С возвращением', register: 'Начните свою историю', verify: 'Проверьте почту' };
  dialog(titles[mode], `<p class="muted">${mode === 'verify' ? 'Введите шестизначный код из письма, чтобы подтвердить аккаунт.' : 'Личный кабинет гостя гостиницы.'}</p>
    <form id="auth-form" class="stack">
      ${field('Имя пользователя', 'username', 'text', username, 'required maxlength="64" autocomplete="username" ' + (mode === 'register' ? 'pattern="[A-Za-z0-9_.\\-]{3,64}" title="От 3 до 64 латинских букв, цифр, точек, дефисов или подчёркиваний"' : ''))}
      ${mode === 'register' ? field('Email', 'email', 'email', '', 'required maxlength="254" autocomplete="email"') : ''}
      ${mode === 'verify' ? field('Код подтверждения', 'OTPCode', 'text', '', 'required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="one-time-code"') : field('Пароль', 'password', 'password', '', `required ${mode === 'register' ? 'minlength="8"' : ''} maxlength="72" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}"`)}
      <p class="form-error" role="alert"></p><button class="button full">${mode === 'login' ? 'Войти в аккаунт' : mode === 'register' ? 'Создать аккаунт' : 'Подтвердить email'} <span>↗</span></button>
      <div class="auth-links">${mode === 'login' ? '<button type="button" class="text-button" id="go-register">Создать аккаунт</button><button type="button" class="text-button" id="go-verify">Подтвердить email</button>' : '<button type="button" class="text-button" id="go-login">Уже есть аккаунт? Войти</button>'}${mode === 'verify' ? '<button type="button" class="text-button" id="resend">Отправить код ещё раз</button>' : ''}</div>
    </form>`);
  $('#go-register')?.addEventListener('click', () => authDialog('register', next));
  $('#go-login')?.addEventListener('click', () => authDialog('login', next, $('#auth-form').elements.username.value));
  $('#go-verify')?.addEventListener('click', () => authDialog('verify', next, $('#auth-form').elements.username.value));
  $('#resend')?.addEventListener('click', async event => {
    const username = $('#auth-form').elements.username.value.trim();
    if (!username) return toast('Сначала укажите имя пользователя.');
    event.target.disabled = true;
    try { await api.request('/auth/register/resend', { method: 'POST', body: { username } }); toast('Если аккаунт ожидает подтверждения, код отправлен.'); }
    catch (error) { toast(error.message); }
    finally { if (event.target.isConnected) event.target.disabled = false; }
  });
  $('#auth-form').onsubmit = event => { event.preventDefault(); submit(event.target, async data => {
    data.username = data.username.trim();
    if (data.password && new TextEncoder().encode(data.password).length > 72) throw new Error('Пароль должен занимать не более 72 байт UTF-8.');
    if (mode === 'register') { await api.request('/auth/register', { method: 'POST', body: data }); authDialog('verify', next, data.username); }
    else if (mode === 'verify') { await api.request('/auth/register/verify', { method: 'POST', body: data }); toast('Email подтверждён. Теперь войдите.'); authDialog('login', next, data.username); }
    else {
      await api.login(data); user = await api.request('/auth/me', { auth: true }); account(); modal.close(); toast('Рады видеть вас, ' + (user.firstname || user.username));
      if (next) next(); else renderRoute();
    }
  }); };
}

function catalog() {
  main.innerHTML = `<section class="hero"><div class="hero-copy"><span class="eyebrow"><span class="tiny-star">✳</span> HOTELFLOW / БРОНИРОВАНИЕ НОМЕРОВ</span><h1>Ваш номер.<br>Ваше время.<br><em>Ваш отдых.</em></h1><p>Выберите номер для деловой поездки<br class="desktop"> или неспешных выходных в гостинице.</p><a class="hero-link" href="#results">Подобрать номер <span>↓</span></a></div><div class="hero-art hotel-hero"><div class="hero-room">${scene({id:'hotel-hero'},true)}</div><div class="hotel-seal">HF<span>HOTELFLOW</span></div><div class="hero-art-label"><span>ВАШЕ ЛИЧНОЕ ПРОСТРАНСТВО</span><strong>Остановитесь.<br><em>Насладитесь моментом.</em></strong></div></div></section>
    <section class="search-panel" aria-label="Поиск номеров"><form id="search-form"><div class="search-main">${field('Номер или расположение', 'address', 'search', query.address || '', 'placeholder="Все номера гостиницы"')}${field('Заезд', 'start', 'date', query.start || '', `min="${today()}"`)}${field('Выезд', 'end', 'date', query.end || '', `min="${today()}"`)}<button class="button search-button">Выбрать номер <span>↗</span></button></div>
    <div class="filter-row"><label class="select-label">Категория номера <input name="homeType" placeholder="Любой" value="${e(query.homeType || '')}" list="types"></label><datalist id="types"><option>Стандарт</option><option>Комфорт</option><option>Делюкс</option><option>Люкс</option><option>Семейный</option></datalist><label class="select-label">От, ₽ <input type="number" name="minPrice" min="0" value="${e(query.minPrice || '')}" placeholder="0"></label><label class="select-label">До, ₽ <input type="number" name="maxPrice" min="0" value="${e(query.maxPrice || '')}" placeholder="Любая цена"></label><label class="check"><input type="checkbox" name="internet" ${query.internet ? 'checked' : ''}> С интернетом</label><button type="button" class="text-button" id="reset-search">Сбросить</button></div></form></section>
    <section id="results" class="results"><div class="section-head"><div><span class="eyebrow">НОМЕРНОЙ ФОНД</span><h2>Номер под ваши планы<span class="count" id="result-count"></span></h2></div><label class="sort-label">Сортировать <select id="sort"><option value="asc">Сначала дешевле</option><option value="desc">Сначала дороже</option></select></label></div><div id="room-list">${loading()}</div><div class="pagination" id="pagination"></div></section>
    <section class="promise"><span class="promise-number">01 /</span><h2>Забронируйте сегодня.<br><em>Отдыхайте с удовольствием.</em></h2><p>Категория, даты, подтверждение.<br>Ваше бронирование — в личном кабинете.</p><span class="promise-star" aria-hidden="true">✳</span></section>`;
  $('#sort').value = query.direction || 'asc';
  $('#search-form').onsubmit = event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target));
    try {
      if (data.start || data.end) validateDates(data.start, data.end);
      if (data.minPrice && data.maxPrice && +data.minPrice > +data.maxPrice) throw new Error('Максимальная цена должна быть не меньше минимальной.');
      query = { ...data, direction: $('#sort').value }; if (data.internet) query.internet = 'true'; page = 0; loadRooms();
    } catch (err) { toast(err.message); }
  };
  $('#sort').onchange = () => { query.direction = $('#sort').value; page = 0; loadRooms(); };
  $('#reset-search').onclick = () => { query = {}; page = 0; catalog(); };
  loadRooms();
}
let searchVersion = 0;
async function loadRooms() {
  const version = ++searchVersion, route = routeVersion;
  $('#room-list').innerHTML = loading(); $('#pagination').innerHTML = '';
  try {
    const params = new URLSearchParams({ page, size: 9, sort: 'price', direction: query.direction || 'asc' });
    for (const key of ['address','homeType','minPrice','maxPrice','internet','start','end']) if (query[key]) params.set(key, query[key]);
    const result = await api.request('/rooms?' + params);
    if (version !== searchVersion || route !== routeVersion) return;
    rooms = result.content; pageCount = result.totalPages;
    $('#result-count').textContent = result.totalElements;
    $('#room-list').innerHTML = rooms.length ? `<div class="room-grid">${rooms.map(room => `<article class="room-card"><button class="room-image" data-room="${e(room.id)}" aria-label="Открыть ${e(room.homeType)}, ${e(room.address)}">${scene(room)}<span class="room-tag">${e(room.homeType)}</span><span class="round-arrow">↗</span></button><div class="room-info"><h3><button class="text-button room-title" data-room="${e(room.id)}">${e(room.address)}</button></h3><div class="amenities">${amenities(room) || '<span>Удобства уточняются</span>'}</div><div class="room-bottom"><span><strong>${money(room.price)}</strong><small> / ночь</small></span><button class="text-button" data-room="${e(room.id)}">Подробнее ↗</button></div></div></article>`).join('')}</div>` : `<div class="empty"><span class="empty-icon">⌕</span><h3>Пока ничего не нашлось</h3><p>Измените категорию, даты проживания или диапазон цен.</p><button class="button" data-action="reset">Сбросить фильтры</button></div>`;
    $('#pagination').innerHTML = pageCount > 1 ? `<button class="button secondary" data-action="prev" ${page === 0 ? 'disabled' : ''}>← Назад</button><span>${page + 1} / ${pageCount}</span><button class="button secondary" data-action="next" ${page + 1 >= pageCount ? 'disabled' : ''}>Далее →</button>` : '';
  } catch (error) { if (version === searchVersion && route === routeVersion) $('#room-list').innerHTML = errorBlock(error, 'reload'); }
}

async function roomDialog(id) {
  dialog('О номере', loading(), true);
  const version = dialogVersion;
  try {
    const room = await api.request('/rooms/' + encodeURIComponent(id));
    if (!modal.open || version !== dialogVersion) return;
    dialog(e(room.homeType), `<div class="detail-grid"><div>${scene(room, true)}<h3>${e(room.address)}</h3><div class="amenities detail-amenities">${amenities(room)}</div><p class="muted">Удобства указаны для выбранного номера. Проверьте даты перед подтверждением бронирования.</p><a class="text-button" href="https://www.openstreetmap.org/?mlat=${encodeURIComponent(room.latitude)}&mlon=${encodeURIComponent(room.longitude)}#map=15/${encodeURIComponent(room.latitude)}/${encodeURIComponent(room.longitude)}" target="_blank" rel="noopener noreferrer">Посмотреть на карте ↗</a></div><form id="book-form" class="booking-box stack"><p><strong class="price-large">${money(room.price)}</strong> <span class="muted">/ ночь</span></p>${field('Заезд', 'start_date', 'date', query.start || '', `required min="${today()}"`)}${field('Выезд', 'end_date', 'date', query.end || '', `required min="${today()}"`)}<div class="total" id="booking-total">Выберите даты проживания</div><p class="form-error" role="alert"></p><button class="button full">Забронировать ↗</button><p class="fine">От 1 до 30 ночей. Итоговую стоимость и доступность подтверждает сервер.</p></form></div>${isManager() ? `<details class="management"><summary>Управление номером</summary><div class="actions"><button class="button secondary" id="edit-room">Редактировать</button><button class="text-button danger" id="delete-room">Удалить номер</button></div></details>` : ''}`, true);
    const form = $('#book-form');
    form.oninput = () => { const n = nights(form.elements.start_date.value, form.elements.end_date.value); $('#booking-total').textContent = n >= 1 && n <= 30 ? `${n} ноч. × ${money(room.price)} = ${money(n * room.price)}` : 'Выберите от 1 до 30 ночей'; };
    form.oninput();
    form.onsubmit = event => { event.preventDefault(); if (!requireUser(() => roomDialog(id))) return; submit(form, async data => { validateDates(data.start_date, data.end_date); await api.request('/reservations', { auth: true, method: 'POST', body: { roomId: id, ...data } }); modal.close(); toast('Номер забронирован. Ждём вас в гостинице!'); location.hash = '/trips'; if (location.hash === '#/trips') renderRoute(); }); };
    if ($('#edit-room')) $('#edit-room').onclick = () => { if (requireUser(() => roomEditor(room))) roomEditor(room); };
    if ($('#delete-room')) $('#delete-room').onclick = () => { if (requireUser(() => roomDialog(id))) confirmDialog('Удалить номер?', 'Номер будет удалён из каталога. Сервер запретит удаление при наличии связанных бронирований.', async () => { await api.request('/rooms/' + id, { method: 'DELETE', auth: true }); toast('Номер удалён.'); location.hash = '/'; renderRoute(); }); };
  } catch (error) { if (modal.open && version === dialogVersion) dialog('О номере', errorBlock(error)); }
}

function roomEditor(room = {}) {
  if (!isManager()) { toast('Управление номерным фондом доступно сотрудникам.'); return; }
  dialog(room.id ? 'Редактировать номер' : 'Добавить гостиничный номер', `<form id="room-form" class="stack"><datalist id="room-categories">${categories.map(c => `<option>${e(c)}</option>`).join('')}</datalist><p class="muted">Укажите категорию и обозначение номера. Стоимость — за одну ночь в рублях.</p><div class="form-grid">${field('Категория номера', 'homeType', 'text', room.homeType, 'required maxlength="100" placeholder="Например, Стандарт" list="room-categories"')}${field('Цена за ночь, ₽', 'price', 'number', room.price, 'required min="0" step="1" max="9007199254740991"')}</div>${field('Расположение / обозначение номера', 'address', 'text', room.address, 'required maxlength="255" placeholder="Например, Номер 204 · второй этаж"')}<div class="form-grid">${field('Широта', 'latitude', 'number', room.latitude, 'required min="-90" max="90" step="any"')}${field('Долгота', 'longitude', 'number', room.longitude, 'required min="-180" max="180" step="any"')}</div><fieldset class="checkboxes"><legend>Удобства</legend>${[['hasTV','Телевизор'],['hasInternet','Интернет'],['hasWifi','Wi-Fi'],['hasKitchen','Мини-кухня'],['hasAirCon','Кондиционер']].map(([key,label]) => `<label class="check"><input type="checkbox" name="${key}" ${room[key] ? 'checked' : ''}>${label}</label>`).join('')}</fieldset><p class="form-error" role="alert"></p><button class="button full">${room.id ? 'Сохранить изменения' : 'Добавить номер'} ↗</button></form>`, true);
  $('#room-form').onsubmit = event => { event.preventDefault(); submit(event.target, async data => {
    const body = roomPayload(data);
    await api.request('/rooms' + (room.id ? '/' + room.id : ''), { method: room.id ? 'PUT' : 'POST', auth: true, body });
    modal.close(); toast('Номер сохранён.'); location.hash = '/'; renderRoute();
  }); };
}

function confirmDialog(title, description, action) {
  dialog(title, `<form id="confirm-form" class="stack"><p class="muted">${e(description)}</p><p class="form-error" role="alert"></p><div class="actions"><button type="button" class="button secondary" data-action="close">Назад</button><button class="button">Подтвердить</button></div></form>`);
  $('#confirm-form').onsubmit = event => { event.preventDefault(); submit(event.target, async () => { await action(); modal.close(); }); };
}

async function tripPage() {
  const version = routeVersion;
  main.innerHTML = `<section class="page-shell"><div class="section-head"><div><span class="eyebrow">ЛИЧНЫЙ КАБИНЕТ ГОСТЯ</span><h1 class="page-title">Мои бронирования<span class="brand-dot">.</span></h1><p class="muted">Ближайшие заезды и история проживания.</p></div><a class="button secondary" href="#/">Выбрать номер ↗</a></div><div id="trip-list">${loading()}</div></section>`;
  if (!user) { $('#trip-list').innerHTML = `<div class="empty"><span class="empty-icon">↗</span><h3>Управляйте своими бронированиями</h3><p>Войдите, чтобы увидеть свои бронирования.</p><button class="button" data-action="login">Войти</button></div>`; return; }
  try {
    trips = await api.request('/reservations', { auth: true });
    if (version !== routeVersion) return;
    trips.sort((a,b) => b.startDate.localeCompare(a.startDate));
    $('#trip-list').innerHTML = trips.length ? `<div class="trip-list">${trips.map(t => {
      const editable = ['PENDING','APPROVED'].includes(t.status) && t.startDate >= today();
      const reviewable = ['APPROVED','COMPLETED'].includes(t.status) && t.endDate <= today();
      return `<article class="trip"><div class="trip-date"><strong>${new Date(t.startDate + 'T12:00:00').getDate()}</strong><span>${new Intl.DateTimeFormat('ru-RU',{month:'short'}).format(new Date(t.startDate + 'T12:00:00'))}</span></div><div class="trip-details"><span class="badge ${t.status.toLowerCase()}">${statusName[t.status] || e(t.status)}</span><h3>${date(t.startDate)} — ${date(t.endDate)}</h3><button class="text-button" data-room="${e(t.roomId)}">Открыть номер ↗</button><small class="trip-id">Бронь ${e(t.id)}</small></div><div class="trip-right"><strong>${money(t.price)}</strong><span class="muted">${nights(t.startDate,t.endDate)} ноч.</span><div class="actions">${editable ? `<button class="text-button" data-trip-edit="${e(t.id)}">Изменить даты</button><button class="text-button danger" data-trip-cancel="${e(t.id)}">Отменить</button>` : ''}${isManager() && t.status === 'PENDING' ? `<button class="text-button" data-trip-status="${e(t.id)}" data-status="APPROVED">Подтвердить</button>` : ''}${isManager() && t.status === 'APPROVED' && t.endDate <= today() ? `<button class="text-button" data-trip-status="${e(t.id)}" data-status="COMPLETED">Завершить</button>` : ''}${reviewable ? `<button class="text-button" data-reviews="${e(t.id)}">Оценка проживания ↗</button>` : ''}</div></div></article>`;
    }).join('')}</div>` : `<div class="empty"><span class="empty-icon">⌂</span><h3>У вас пока нет бронирований</h3><p>Выберите номер и даты вашего первого проживания.</p><a class="button" href="#/">Посмотреть номера ↗</a></div>`;
  } catch (error) { if (version === routeVersion) $('#trip-list').innerHTML = errorBlock(error, 'route-retry'); }
}

function editTrip(id) {
  const trip = trips.find(t => t.id === id);
  dialog('Изменить даты проживания', `<form id="trip-form" class="stack">${field('Заезд', 'start_date', 'date', trip.startDate, `required min="${today()}"`)}${field('Выезд', 'end_date', 'date', trip.endDate, `required min="${today()}"`)}<p class="muted">При изменении дат сервер пересчитает стоимость и проверит доступность номера.</p><p class="form-error" role="alert"></p><button class="button">Сохранить даты ↗</button></form>`);
  $('#trip-form').onsubmit = event => { event.preventDefault(); submit(event.target, async data => { validateDates(data.start_date,data.end_date); await api.request('/reservations/' + id, { method: 'PUT', auth: true, body: { roomId: trip.roomId, ...data } }); modal.close(); toast('Даты обновлены.'); tripPage(); }); };
}

async function reviewsDialog(id) {
  dialog('Как прошло проживание?', loading());
  const version = dialogVersion;
  try {
    const reviews = await api.request(`/reservations/${id}/reviews`, { auth: true });
    if (!modal.open || version !== dialogVersion) return;
    dialog('Как прошло проживание?', reviews.length ? `<div class="stack"><p class="muted">Ваша оценка</p>${reviews.map(r => `<div class="review"><span class="stars" aria-label="${e(r.rating)} из 5">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span><button class="text-button danger" data-review-delete="${e(r.id)}">Удалить оценку</button></div>`).join('')}</div>` : `<form id="review-form" class="stack"><p class="muted">Оцените проживание от 1 до 5. Одно проживание — одна оценка.</p><fieldset class="rating"><legend>Оценка</legend>${[1,2,3,4,5].map(n => `<label><input type="radio" name="rating" value="${n}" required><span>${n} ★</span></label>`).join('')}</fieldset><p class="form-error" role="alert"></p><button class="button">Отправить оценку ↗</button></form>`);
    $('#review-form')?.addEventListener('submit', event => { event.preventDefault(); submit(event.target, async data => { await api.request(`/reservations/${id}/reviews`, { auth: true, method: 'POST', body: { rating: Number(data.rating) } }); toast('Спасибо за оценку!'); reviewsDialog(id); }); });
    modal.querySelectorAll('[data-review-delete]').forEach(button => button.onclick = () => confirmDialog('Удалить оценку?', 'После удаления вы сможете оценить поездку заново.', async () => { await api.request(`/reservations/${id}/reviews/${button.dataset.reviewDelete}`, { method:'DELETE', auth:true }); toast('Оценка удалена.'); }));
  } catch (error) { if (modal.open && version === dialogVersion) dialog('Оценка проживания', errorBlock(error)); }
}

function profilePage() {
  main.innerHTML = `<section class="page-shell narrow-page"><span class="eyebrow">НЕМНОГО О ВАС</span><h1 class="page-title">Личный кабинет<span class="brand-dot">.</span></h1>${user ? `<div class="profile-panel"><div class="profile-header"><span class="avatar large">${e((user.firstname || user.username)[0].toUpperCase())}</span><div><h2>${e(user.username)}</h2><p class="muted">${e(user.email)}</p></div><span class="badge approved">Email подтверждён</span></div><form id="profile-form" class="stack"><div class="form-grid">${field('Имя', 'firstname', 'text', user.firstname, 'minlength="2" maxlength="100" autocomplete="given-name"')}${field('Фамилия', 'lastname', 'text', user.lastname, 'minlength="2" maxlength="100" autocomplete="family-name"')}</div>${field('Телефон', 'phoneNumber', 'tel', user.phoneNumber, 'pattern="\\+[1-9][0-9]{1,14}" placeholder="+79991234567" autocomplete="tel"')}<p class="form-error" role="alert"></p><div class="actions"><button class="button">Сохранить профиль ↗</button><button type="button" class="text-button danger" id="logout">Выйти из аккаунта</button></div></form></div>` : `<div class="empty"><h3>Войдите в свой аккаунт</h3><p>Здесь будут ваши контактные данные.</p><button class="button" data-action="login">Войти</button></div>`}</section>`;
  if (!user) return;
  $('#profile-form').onsubmit = event => { event.preventDefault(); submit(event.target, async data => { for (const key of Object.keys(data)) data[key] = data[key].trim() || null; await api.request('/auth/me', { method: 'PUT', auth: true, body: data }); user = await api.request('/auth/me', { auth: true }); account(); toast('Профиль сохранён.'); profilePage(); }); };
  $('#logout').onclick = () => confirmDialog('Выйти из аккаунта?', 'Текущая сессия будет завершена.', async () => { let error; try { await api.logout(); } catch (err) { error = err; } user = null; account(); location.hash = '/'; renderRoute(); toast(error ? 'Вы вышли на этом устройстве. Сервер не подтвердил отзыв: ' + error.message : 'Вы вышли из аккаунта.'); });
}

function renderRoute() {
  routeVersion++;
  const path = location.hash.slice(1).split('?')[0] || '/';
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (path === '/trips' ? 'trips' : path === '/guide' ? 'guide' : path === '/' ? 'catalog' : '')));
  if (path === '/staff') staffPage(); else if (path === '/guide') guidePage(); else if (path === '/trips') tripPage(); else if (path === '/profile') profilePage(); else catalog();
}
document.addEventListener('click', async event => {
  const button = event.target.closest('button,[data-room]'); if (!button || button.disabled) return;
  try {
    const d = button.dataset;
    if (d.room) return roomDialog(d.room);
    if (d.tripEdit) return editTrip(d.tripEdit);
    if (d.reviews) return reviewsDialog(d.reviews);
    if (d.tripCancel) return confirmDialog('Отменить бронирование?', 'Номер освободится на выбранные даты. Чтобы вернуть бронирование, потребуется оформить его заново.', async () => { await api.request('/reservations/' + d.tripCancel, { method: 'DELETE', auth: true }); toast('Бронирование отменено.'); tripPage(); });
    if (d.tripStatus) return confirmDialog('Изменить статус поездки?', `Новый статус: ${statusName[d.status]}.`, async () => { await api.request(`/reservations/${d.tripStatus}/status?status=${d.status}`, { method:'PATCH', auth:true }); toast('Статус обновлён.'); tripPage(); });
    switch (d.action) {
      case 'close': modal.close(); break;
      case 'login': authDialog(); break;
      case 'register': authDialog('register'); break;
      case 'new-room': if (requireUser(() => roomEditor())) roomEditor(); break;
      case 'reload': loadRooms(); break;
      case 'route-retry': renderRoute(); break;
      case 'reset': query = {}; page = 0; catalog(); break;
      case 'prev': if (page > 0) { page--; loadRooms(); } break;
      case 'next': if (page + 1 < pageCount) { page++; loadRooms(); } break;
    }
  } catch (error) { toast(error.message); }
});
$('#connection').onclick = () => {
  dialog('Подключение к backend', `<form id="connection-form" class="stack"><p class="muted">Адрес Spring Boot без /api. Изменение адреса завершит текущую сессию в этом интерфейсе.</p>${field('Адрес API', 'url', 'url', baseUrl, 'required placeholder="http://localhost:8080"')}<p class="form-error" role="alert"></p><button class="button">Сохранить и перезагрузить</button></form>`);
  $('#connection-form').onsubmit = event => { event.preventDefault(); submit(event.target, async data => { const url = new URL(data.url); if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('Укажите HTTP(S) адрес сервера без пароля, параметров и якоря.'); api.clear(); localStorage.setItem('hotelflow.apiUrl', url.href.replace(/\/$/, '')); location.reload(); }); };
};
modal.addEventListener('close', () => { if (!modal.open) dialogVersion++; });
modal.addEventListener('click', event => { if (event.target === modal) { const rect = modal.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) modal.close(); } });
window.addEventListener('hashchange', () => { if (['#results', '#main'].includes(location.hash)) return; renderRoute(); window.scrollTo({ top: 0 }); });
account();
if (api.hasSession()) {
  main.innerHTML = loading();
  try { await api.restore(); user = await api.request('/auth/me', { auth: true }); } catch (error) { toast(error.message); }
}
account(); renderRoute();


function guidePage() {
  main.innerHTML = `<section class="page-shell guide-page"><span class="eyebrow">ПРОСТОЕ БРОНИРОВАНИЕ</span><h1 class="page-title">Спланируйте проживание.<br><em>Остальное — по шагам.</em></h1><p class="muted lead">Выбор номера и управление бронированием в одном личном кабинете.</p><div class="guide-grid"><article><span>01</span><h2>Выберите номер</h2><p>Укажите даты и категорию. Поиск покажет номера, свободные на весь выбранный период.</p></article><article><span>02</span><h2>Подтвердите бронь</h2><p>Войдите в аккаунт, проверьте даты и стоимость. После успешного оформления бронирование появится в личном кабинете.</p></article><article><span>03</span><h2>Управляйте планами</h2><p>Посмотрите статус брони, измените даты до начала проживания или отмените её, если планы поменялись.</p></article></div><div class="faq"><span class="eyebrow">ПОЛЕЗНО ПЕРЕД ЗАЕЗДОМ</span><h2>Частые вопросы</h2><details><summary>На какой срок можно забронировать номер?</summary><p>От одной до 30 ночей. Дата заезда — сегодня или позже, дата выезда должна быть после даты заезда.</p></details><details><summary>Как изменить даты?</summary><p>Откройте «Мои бронирования» и нажмите «Изменить даты». Для активной брони изменение доступно до начала проживания. Стоимость пересчитывается при сохранении.</p></details><details><summary>Нужна ли регистрация?</summary><p>Просматривать номера можно без аккаунта. Для оформления бронирования зарегистрируйтесь и подтвердите email кодом из письма.</p></details><details><summary>Где находится подтверждение?</summary><p>Ваше бронирование и его актуальный статус отображаются в разделе «Мои бронирования». При ошибке оформления проверьте этот раздел перед повторной отправкой.</p></details><details><summary>Как оплачивается проживание?</summary><p>Онлайн-оплата в интерфейсе не предусмотрена. Условия расчёта уточняйте у гостиницы перед заездом.</p></details><details><summary>Когда можно оценить проживание?</summary><p>После даты выезда можно оставить оценку от 1 до 5 для подтверждённого или завершённого проживания.</p></details></div><a class="button" href="#/">Выбрать номер ↗</a></section>`;
}

async function staffPage(staffPageIndex = 0) {
  const version = routeVersion;
  main.innerHTML = `<section class="page-shell"><div class="section-head"><div><span class="eyebrow">СЛУЖБА РАЗМЕЩЕНИЯ</span><h1 class="page-title">Номерной фонд.</h1><p class="muted">Категории, оснащение и стоимость проживания.</p></div>${isManager() ? '<button class="button" data-action="new-room">+ Добавить номер</button>' : ''}</div><div id="staff-content">${loading()}</div></section>`;
  if (!user) {
    $('#staff-content').innerHTML = '<div class="empty"><span class="empty-icon">⌂</span><h3>Вход для сотрудников</h3><p>Войдите под учётной записью сотрудника гостиницы.</p><button class="button" data-action="login">Войти</button></div>';
    return;
  }
  if (!isManager()) {
    $('#staff-content').innerHTML = '<div class="empty"><h3>Раздел для сотрудников гостиницы</h3><p>Этот аккаунт не настроен для работы с номерным фондом. Ваши бронирования доступны в личном кабинете.</p><a class="button" href="#/trips">Мои бронирования ↗</a></div>';
    return;
  }
  try {
    const result = await api.request('/rooms?' + new URLSearchParams({page:staffPageIndex,size:20,sort:'homeType',direction:'asc'}));
    if (version !== routeVersion) return;
    $('#staff-content').innerHTML = `<div class="staff-summary"><span>Номеров в каталоге <strong>${result.totalElements}</strong></span><span>Страница <strong>${staffPageIndex + 1} / ${Math.max(1,result.totalPages)}</strong></span></div>${result.content.length ? '<div class="table-wrap"><table class="staff-table"><thead><tr><th>Номер / расположение</th><th>Категория</th><th>Стоимость за ночь</th><th>Оснащение</th><th>Действия</th></tr></thead><tbody>' + result.content.map(room => `<tr><td><button class="text-button" data-room="${e(room.id)}">${e(room.address)}</button></td><td>${e(room.homeType)}</td><td>${money(room.price)}</td><td><div class="amenities">${amenities(room)}</div></td><td><button class="text-button" data-staff-edit="${e(room.id)}">Редактировать ↗</button></td></tr>`).join('') + '</tbody></table></div>' : '<div class="empty"><h3>Номерной фонд пока пуст</h3><p>Добавьте первый номер гостиницы.</p><button class="button" data-action="new-room">Добавить номер</button></div>'}<div class="pagination"><button class="button secondary" id="staff-prev" ${staffPageIndex === 0 ? 'disabled' : ''}>← Назад</button><button class="button secondary" id="staff-next" ${staffPageIndex + 1 >= result.totalPages ? 'disabled' : ''}>Далее →</button></div>`;
    $('#staff-prev').onclick = () => staffPage(staffPageIndex - 1);
    $('#staff-next').onclick = () => staffPage(staffPageIndex + 1);
    document.querySelectorAll('[data-staff-edit]').forEach(button => button.onclick = () => roomEditor(result.content.find(room => room.id === button.dataset.staffEdit)));
  } catch (error) { if (version === routeVersion) $('#staff-content').innerHTML = errorBlock(error,'route-retry'); }
}
