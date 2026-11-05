export const categories = ['Стандарт', 'Комфорт', 'Делюкс', 'Люкс', 'Семейный'];
export function canManage(user, config = {}) {
  if (!user) return false;
  return user.role === 'ADMIN' || (Array.isArray(config.managerUsernames) && config.managerUsernames.includes(user.username));
}
export function roomPayload(data) {
  const result = {
    homeType: data.homeType.trim(), address: data.address.trim(),
    price: Number(data.price), latitude: Number(data.latitude), longitude: Number(data.longitude)
  };
  for (const key of ['hasTV', 'hasInternet', 'hasWifi', 'hasKitchen', 'hasAirCon']) result[key] = Boolean(data[key]);
  return result;
}
