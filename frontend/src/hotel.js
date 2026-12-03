export const categories = ['Стандарт', 'Комфорт', 'Делюкс', 'Люкс', 'Семейный'];
export const isRoomImagePath = value => typeof value === 'string'
  && /^\/room-images\/[A-Za-z0-9._-]+\.(?:webp|jpe?g|png)$/i.test(value)
  && value.startsWith('/room-images/');
export function canManage(user) {
  return Array.isArray(user?.permissions) && user.permissions.includes('ROOM_MANAGE');
}
export function roomPayload(data) {
  const result = {
    homeType: data.homeType.trim(), address: data.address.trim(),
    price: Number(data.price), latitude: Number(data.latitude), longitude: Number(data.longitude),
    capacity: Number(data.capacity), imageUrl: data.imageUrl.trim()
  };
  for (const key of ['hasTV', 'hasInternet', 'hasWifi', 'hasKitchen', 'hasAirCon']) result[key] = Boolean(data[key]);
  return result;
}
