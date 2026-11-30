export const categories = ['Стандарт', 'Комфорт', 'Делюкс', 'Люкс', 'Семейный'];
export function canManage(user) {
  return Array.isArray(user?.permissions) && user.permissions.includes('ROOM_MANAGE');
}
export function roomPayload(data) {
  const result = {
    homeType: data.homeType.trim(), address: data.address.trim(),
    price: Number(data.price), latitude: Number(data.latitude), longitude: Number(data.longitude)
  };
  for (const key of ['hasTV', 'hasInternet', 'hasWifi', 'hasKitchen', 'hasAirCon']) result[key] = Boolean(data[key]);
  return result;
}
