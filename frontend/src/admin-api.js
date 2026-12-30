export function createAdminApi(api) {
  const path = (resource, id) => '/admin/' + resource + '/' + encodeURIComponent(id);
  return {
    list(resource, page, filters = {}) {
      const params = new URLSearchParams({ page, size: 20 });
      for (const [key, value] of Object.entries(filters)) {
        if (value) params.set(key, value);
      }
      return api.request('/admin/' + resource + '?' + params, { auth: true });
    },
    get(resource, id) {
      return api.request(path(resource, id), { auth: true });
    },
    remove(resource, id) {
      return api.request(path(resource, id), { method: 'DELETE', auth: true });
    },
    saveRoom(room, id, files = [], removedPhotoIds = []) {
      let body = room;
      if (files.length || removedPhotoIds.length) {
        body = new FormData();
        body.append('room', new Blob([JSON.stringify(room)], { type: 'application/json' }), 'room.json');
        for (const file of files) body.append('photos', file);
        for (const photoId of removedPhotoIds) body.append('removedPhotoIds', photoId);
      }
      if (id) {
        const params = new URLSearchParams({ roomId: id });
        return api.request('/admin/rooms/updateRoom?' + params, { method: 'PUT', auth: true, body });
      }
      return api.request('/admin/rooms/createRoom', { method: 'POST', auth: true, body });
    },
    updateStatus(reservationId, status) {
      const params = new URLSearchParams({ reservationId, status });
      return api.request('/admin/reservations/updateReservationStatus?' + params, { method: 'POST', auth: true });
    },
    updateUser(id, body) {
      return api.request(path('users', id), { method: 'PUT', auth: true, body });
    }
  };
}
