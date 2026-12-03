import { date, esc as e, money, statusName, today } from './utils.js';

const sections = {
  rooms: { title: 'Номера', columns: ['Номер', 'Категория / вместимость', 'Цена за ночь', 'Удобства', 'Действия'], empty: 'В каталоге пока нет номеров.' },
  reservations: { title: 'Бронирования', columns: ['Бронь и гость', 'Заезд / выезд', 'Сумма', 'Статус', 'Действия'], empty: 'Бронирования не найдены.' },
  users: { title: 'Пользователи', columns: ['Имя и логин', 'Email', 'Телефон', 'Учётная запись', 'Действия'], empty: 'Пользователи не найдены.' },
  reviews: { title: 'Отзывы', columns: ['Отзыв', 'Бронирование', 'Оценка', 'Действия'], empty: 'Отзывы не найдены.' }
};

const statusLabels = { APPROVED: 'Подтвердить', CANCELED: 'Отменить', COMPLETED: 'Завершить' };

export function reservationActions(reservation, day = today()) {
  if (['APPROVED', 'ACTIVE'].includes(reservation.status) && reservation.endDate <= day) return ['COMPLETED'];
  if (reservation.startDate < day) return [];
  if (reservation.status === 'REQUESTED') return ['APPROVED', 'CANCELED'];
  if (reservation.status === 'APPROVED') return ['CANCELED'];
  return [];
}

const shortId = id => e(String(id ?? '').slice(0, 8));
const name = record => [record.firstname, record.lastname].filter(Boolean).join(' ') || record.username;
const badge = status => `<span class="badge ${e(status.toLowerCase())}">${e(statusName[status] || status)}</span>`;
const actionButton = (action, id, label, danger = false) =>
  `<button type="button" class="text-button${danger ? ' danger' : ''}" data-staff-action="${action}" data-id="${e(id)}">${label}</button>`;

function row(resource, record, amenities) {
  const open = actionButton('open', record.id, resource === 'rooms' ? 'Редактировать' : 'Открыть');
  if (resource === 'rooms') {
    return `<tr><td><strong>${e(record.address)}</strong></td><td>${e(record.homeType)}<small>До ${e(record.capacity ?? 1)} чел.</small></td><td>${money(record.price)}</td><td><div class="amenities">${amenities(record) || '—'}</div></td><td><div class="actions">${open}${actionButton('delete', record.id, 'Удалить', true)}</div></td></tr>`;
  }
  if (resource === 'reservations') {
    return `<tr><td><strong>№ ${shortId(record.id)}</strong><small>Гость ${shortId(record.userId)} · номер ${shortId(record.roomId)}</small><small>Гостей: ${e(record.guestCount ?? 1)}</small></td><td>${date(record.startDate)}<small>${date(record.endDate)}</small></td><td>${money(record.price)}</td><td>${badge(record.status)}</td><td>${open}</td></tr>`;
  }
  if (resource === 'users') {
    return `<tr><td><strong>${e(name(record))}</strong><small>${e(record.username)}</small></td><td>${e(record.email)}</td><td>${e(record.phoneNumber || '—')}</td><td>${record.role === 'ADMIN' ? 'Администратор' : 'Гость'}<small>${record.verified ? 'Email подтверждён' : 'Email ожидает подтверждения'}</small></td><td>${open}</td></tr>`;
  }
  return `<tr><td><strong>№ ${shortId(record.id)}</strong></td><td>№ ${shortId(record.reservationId)}</td><td>${e(record.rating)} / 5</td><td><div class="actions">${open}${actionButton('delete', record.id, 'Удалить', true)}</div></td></tr>`;
}

function filterForm(resource, field) {
  const idAttrs = 'placeholder="UUID" pattern="[0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}"';
  if (resource === 'reservations') {
    return `<form class="staff-filters" aria-label="Фильтры бронирований">
      <label>Раздел<select name="view"><option value="active">Активные</option><option value="archive">Архив</option><option value="all">Все бронирования</option></select></label>
      <label>Статус<select name="status"><option value="">Все статусы</option>${Object.entries(statusName).map(([key, label]) => `<option value="${key}">${e(label)}</option>`).join('')}</select></label>
      ${field('Заезд', 'checkIn', 'date')}${field('Выезд', 'checkOut', 'date')}${field('ID номера', 'roomId', 'text', '', idAttrs)}
      <div class="actions"><button class="button">Найти</button><button type="reset" class="button secondary">Сбросить</button><button type="button" class="text-button" data-staff-today="checkIn">Заезды сегодня</button><button type="button" class="text-button" data-staff-today="checkOut">Выезды сегодня</button></div>
    </form>`;
  }
  if (resource === 'reviews') {
    return `<form class="staff-filters" aria-label="Фильтры отзывов">${field('ID бронирования', 'reservationId', 'text', '', idAttrs)}<div class="actions"><button class="button">Найти</button><button type="reset" class="button secondary">Сбросить</button></div></form>`;
  }
  return '';
}

export function createStaffPage({ main, modal, admin, field, dialog, loading, errorBlock, submit, confirmDialog, toast, amenities, roomEditor }) {
  return function renderStaff(tab, user, allowed) {
    const resource = Object.hasOwn(sections, tab) ? tab : 'rooms';
    const section = sections[resource];
    main.innerHTML = `<section class="page-shell"><div class="section-head"><h1 class="page-title">Управление гостиницей</h1>${allowed && resource === 'rooms' ? '<button class="button" data-staff-add>Добавить номер</button>' : ''}</div>${allowed ? `<nav class="staff-nav" aria-label="Управление гостиницей">${Object.entries(sections).map(([key, item]) => `<a href="#/staff/${key}"${key === resource ? ' aria-current="page"' : ''}>${item.title}</a>`).join('')}</nav>${filterForm(resource, field)}` : ''}<div id="staff-content"></div></section>`;
    const content = main.querySelector('#staff-content');
    if (!allowed) {
      content.innerHTML = user
        ? '<div class="empty"><h3>Раздел для сотрудников</h3><a class="button" href="#/trips">Мои бронирования</a></div>'
        : '<div class="empty"><h3>Вход для сотрудников</h3><p>Войдите под учётной записью сотрудника гостиницы.</p><button class="button" data-action="login">Войти</button></div>';
      return;
    }

    let page = 0;
    const defaultFilters = resource === 'reservations' ? { view: 'active' } : {};
    let filters = defaultFilters;
    let requestVersion = 0;

    async function load(nextPage = page) {
      if (!content.isConnected) return;
      const version = ++requestVersion;
      page = nextPage;
      content.innerHTML = loading();
      try {
        const result = await admin.list(resource, page, filters);
        if (!content.isConnected || version !== requestVersion) return;
        if (!result.content.length && page > 0) {
          return load(Math.max(0, Math.min(page - 1, result.totalPages - 1)));
        }
        const rows = result.content.map(record => row(resource, record, amenities)).join('');
        content.innerHTML = rows ? `<div class="staff-summary"><span>Всего: <strong>${e(result.totalElements)}</strong></span></div><div class="table-wrap"><table class="staff-table" aria-label="${section.title}"><thead><tr>${section.columns.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>${result.totalPages > 1 ? `<div class="pagination"><button class="button secondary" data-staff-page="prev" ${page === 0 ? 'disabled' : ''}>Назад</button><span>Страница ${page + 1} из ${e(result.totalPages)}</span><button class="button secondary" data-staff-page="next" ${page + 1 >= result.totalPages ? 'disabled' : ''}>Далее</button></div>` : ''}`
          : `<div class="empty"><h3>${section.empty}</h3></div>`;
      } catch (error) {
        if (!content.isConnected || version !== requestVersion) return;
        content.innerHTML = errorBlock(error, 'staff-retry');
      }
    }

    function remove(id) {
      const descriptions = {
        rooms: ['Удалить номер?', 'Номер будет удалён из каталога. Наличие связанных бронирований блокирует удаление.'],
        users: ['Удалить учётную запись?', 'Учётная запись будет удалена. Связанные данные могут блокировать удаление.'],
        reviews: ['Удалить отзыв?', 'Оценка будет удалена. Гость сможет оставить новую оценку после проживания.']
      };
      const [title, description] = descriptions[resource];
      confirmDialog(title, description, async () => {
        await admin.remove(resource, id);
        toast('Запись удалена.');
        await load();
      });
    }

    function reservationDialog(record) {
      const actions = reservationActions(record);
      dialog('Бронирование', `<dl class="staff-details"><dt>Бронь</dt><dd>${e(record.id)}</dd><dt>Гость</dt><dd>${e(record.userId)}</dd><dt>Номер</dt><dd>${e(record.roomId)}</dd><dt>Заезд</dt><dd>${date(record.startDate)}</dd><dt>Выезд</dt><dd>${date(record.endDate)}</dd><dt>Гостей</dt><dd>${e(record.guestCount ?? 1)}</dd><dt>Стоимость</dt><dd>${money(record.price)}</dd><dt>Статус</dt><dd>${badge(record.status)}</dd></dl>${actions.length ? `<div class="actions">${actions.map(status => `<button type="button" class="button ${status === 'CANCELED' ? 'secondary' : ''}" data-next-status="${status}">${statusLabels[status]}</button>`).join('')}</div>` : ''}`);
      modal.querySelector('[data-next-status]')?.parentElement.addEventListener('click', event => {
        const status = event.target.closest('[data-next-status]')?.dataset.nextStatus;
        if (!actions.includes(status)) return;
        confirmDialog('Изменить статус брони?', `Новый статус: ${statusName[status]}.`, async () => {
          await admin.updateStatus(record.id, status);
          toast('Статус брони обновлён.');
          await load();
        });
      });
    }

    function userDialog(record) {
      const canDelete = record.role === 'USER' && record.id !== user.id;
      dialog('Пользователь', `<p class="muted">${e(record.username)} · ${e(record.email)}</p><form class="stack" data-staff-user-form><div class="form-grid">${field('Имя', 'firstname', 'text', record.firstname, 'minlength="2" maxlength="100"')}${field('Фамилия', 'lastname', 'text', record.lastname, 'minlength="2" maxlength="100"')}</div>${field('Телефон', 'phoneNumber', 'tel', record.phoneNumber, 'pattern="\\+[1-9][0-9]{1,14}" placeholder="+79991234567"')}<p class="form-error" role="alert"></p><div class="actions"><button class="button">Сохранить</button>${canDelete ? '<button type="button" class="text-button danger" data-staff-delete-user>Удалить пользователя</button>' : ''}</div></form>`);
      const form = modal.querySelector('[data-staff-user-form]');
      form.onsubmit = event => {
        event.preventDefault();
        submit(form, async body => {
          for (const key of Object.keys(body)) body[key] = body[key].trim() || null;
          await admin.updateUser(record.id, body);
          modal.close();
          toast('Изменения сохранены.');
          await load();
        });
      };
      form.querySelector('[data-staff-delete-user]')?.addEventListener('click', () => remove(record.id));
    }

    function reviewDialog(record) {
      dialog('Отзыв', `<dl class="staff-details"><dt>Отзыв</dt><dd>${e(record.id)}</dd><dt>Бронирование</dt><dd>${e(record.reservationId)}</dd><dt>Оценка</dt><dd>${e(record.rating)} / 5</dd></dl><button type="button" class="text-button danger" data-staff-delete-review>Удалить отзыв</button>`);
      modal.querySelector('[data-staff-delete-review]').onclick = () => remove(record.id);
    }

    async function open(id) {
      dialog(resource === 'rooms' ? 'Номер' : section.title, `<div data-staff-detail-loading>${loading()}</div>`);
      const pending = modal.querySelector('[data-staff-detail-loading]');
      try {
        const record = await admin.get(resource, id);
        if (!pending.isConnected || !modal.open || !content.isConnected) return;
        if (resource === 'rooms') roomEditor(record, load);
        else if (resource === 'reservations') reservationDialog(record);
        else if (resource === 'users') userDialog(record);
        else reviewDialog(record);
      } catch (error) {
        if (pending.isConnected && modal.open && content.isConnected) pending.innerHTML = errorBlock(error);
      }
    }

    content.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const { staffAction, staffPage, action, id } = button.dataset;
      if (staffAction === 'open') open(id);
      if (staffAction === 'delete') remove(id);
      if (staffPage) load(page + (staffPage === 'next' ? 1 : -1));
      if (action === 'staff-retry') load();
    });

    main.querySelector('[data-staff-add]')?.addEventListener('click', () => roomEditor({}, load));
    const form = main.querySelector('.staff-filters');
    if (form) {
      form.addEventListener('submit', event => {
        event.preventDefault();
        filters = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
        load(0);
      });
      form.addEventListener('reset', () => { filters = defaultFilters; load(0); });
      form.elements.view?.addEventListener('change', () => {
        form.elements.status.value = '';
        form.requestSubmit();
      });
      for (const button of form.querySelectorAll('[data-staff-today]')) {
        button.addEventListener('click', () => {
          form.elements.checkIn.value = '';
          form.elements.checkOut.value = '';
          form.elements[button.dataset.staffToday].value = today();
          form.requestSubmit();
        });
      }
    }
    load();
  };
}
