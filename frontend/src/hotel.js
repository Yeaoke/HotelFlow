export const categories = ['Стандарт', 'Комфорт', 'Делюкс', 'Люкс', 'Семейный'];
export const isRoomImagePath = value => typeof value === 'string'
  && /^\/room-images\/[A-Za-z0-9._-]+\.(?:webp|jpe?g|png)$/i.test(value)
  && value.startsWith('/room-images/');
export const MAX_ROOM_PHOTOS = 5;
export const MAX_ROOM_PHOTO_MB = 5;
const photoId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function uploadedRoomPhotos(room) {
  if (!Array.isArray(room.photos) || !photoId.test(room.id)) return [];
  return room.photos.filter(photo => photo && photoId.test(photo.id) && photo.url === '/rooms/' + room.id + '/photos/' + photo.id);
}

export function roomPhotoUrls(room) {
  const uploaded = uploadedRoomPhotos(room);
  if (uploaded.length) return uploaded.map(photo => photo.url);
  return isRoomImagePath(room.imageUrl) ? [room.imageUrl] : [];
}

export function validateRoomPhotoSelection(existingCount, files) {
  if (existingCount + files.length > MAX_ROOM_PHOTOS) {
    throw new Error('В номере может быть не больше ' + MAX_ROOM_PHOTOS + ' фотографий.');
  }
  for (const file of files) {
    if (!/\.(?:jpe?g|png)$/i.test(file.name)) throw new Error('Выберите фотографии JPEG или PNG.');
    if (file.size === 0 || file.size > MAX_ROOM_PHOTO_MB * 1024 * 1024) {
      throw new Error('Каждая фотография должна быть размером до ' + MAX_ROOM_PHOTO_MB + ' МБ.');
    }
  }
}

export function canManage(user) {
  return Array.isArray(user?.permissions) && user.permissions.includes('ROOM_MANAGE');
}
export function roomPayload(data) {
  const result = {
    homeType: data.homeType.trim(), address: data.address.trim(),
    price: Number(data.price), latitude: Number(data.latitude), longitude: Number(data.longitude),
    capacity: Number(data.capacity), imageUrl: data.imageUrl?.trim() ?? null
  };
  for (const key of ['hasTV', 'hasInternet', 'hasWifi', 'hasKitchen', 'hasAirCon']) result[key] = Boolean(data[key]);
  return result;
}
