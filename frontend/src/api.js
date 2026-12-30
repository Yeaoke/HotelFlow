export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function createClient({ baseUrl, storage, fetcher = fetch, onSessionLost = () => {} }) {
  let access = null, refreshing = null, epoch = 0;
  const key = `hotelflow.refresh:${baseUrl}`;
  const clear = () => { epoch++; access = null; storage.removeItem(key); };
  const store = pair => {
    if (!pair?.accessToken || !pair?.refreshToken) throw new ApiError(502, 'Сервер вернул неполную пару токенов.');
    storage.setItem(key, pair.refreshToken); access = pair.accessToken;
  };
  async function raw(path, { method = 'GET', body, token } = {}) {
    const multipart = body instanceof FormData;
    let response;
    try {
      response = await fetcher(baseUrl + path, {
        method, headers: { Accept: 'application/json', ...(body !== undefined && !multipart ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        ...(body !== undefined ? { body: multipart ? body : JSON.stringify(body) } : {}), cache: 'no-store'
      });
    } catch { throw new ApiError(0, 'Нет соединения с сервером. Проверьте адрес API, запуск backend и настройку CORS.'); }
    const text = await response.text();
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    if (!response.ok) {
      const messages = { 401: 'Войдите снова: сессия истекла или данные входа неверны.', 403: 'Нет доступа к этому действию.', 404: 'Объект больше не найден.', 413: 'Фотографии превышают допустимый размер.', 409: 'Действие конфликтует с текущими данными. Обновите страницу.', 429: 'Слишком много запросов. Подождите минуту.', 503: 'Сервис временно недоступен. Попробуйте позже.' };
      throw new ApiError(response.status, data?.message || messages[response.status] || `Ошибка сервера (${response.status}).`);
    }
    return data;
  }
  async function refresh() {
    if (!refreshing) {
      const token = storage.getItem(key), version = epoch;
      if (!token) throw new ApiError(401, 'Войдите в аккаунт, чтобы продолжить.');
      refreshing = raw('/auth/refresh', { method: 'POST', body: { refreshToken: token } })
        .then(pair => { if (version !== epoch) throw new ApiError(401, 'Сессия завершена.'); store(pair); })
        .catch(error => { if (version === epoch && error.status === 401) { clear(); onSessionLost(); } throw error; })
        .finally(() => { refreshing = null; });
    }
    return refreshing;
  }
  async function request(path, options = {}) {
    if (!options.auth) return raw(path, options);
    const version = epoch;
    function checkSession() {
      if (version !== epoch) throw new ApiError(401, 'Сессия завершена.');
    }
    if (!access) await refresh();
    checkSession();
    const used = access;
    let result;
    try {
      result = await raw(path, { ...options, token: used });
    } catch (error) {
      checkSession();
      if (error.status !== 401) throw error;
      if (access === used) await refresh();
      checkSession();
      result = await raw(path, { ...options, token: access });
    }
    checkSession();
    return result;
  }
  return {
    request, hasSession: () => Boolean(access || storage.getItem(key)),
    async login(body) { const pair = await raw('/auth/login', { method: 'POST', body }); clear(); store(pair); },
    async restore() { if (storage.getItem(key)) await refresh(); },
    async logout() {
      const version = epoch;
      try {
        await request('/auth/logout', { method: 'POST', auth: true });
      } finally {
        if (version === epoch) clear();
      }
    },
    clear
  };
}
