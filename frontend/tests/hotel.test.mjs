import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomPayload, canManage } from '../src/hotel.js';

test('hotel form sends current RoomRequest including distinct Wi-Fi and Internet fields', () => {
  const body = roomPayload({ homeType:' Стандарт ', address:' Номер 204 ', price:'4500', latitude:'55.75', longitude:'37.61', hasWifi:'on', hasAirCon:'on' });
  assert.deepEqual(body, {homeType:'Стандарт',address:'Номер 204',price:4500,latitude:55.75,longitude:37.61,hasTV:false,hasInternet:false,hasWifi:true,hasKitchen:false,hasAirCon:true});
  assert.ok(Object.values(body).every(value => value !== undefined && value !== null));
});
test('room controls require the permission returned by the API', () => {
  assert.equal(canManage(null), false);
  assert.equal(canManage({ username: 'hotel_admin', role: 'ADMIN' }), false);
  assert.equal(canManage({ permissions: [] }), false);
  assert.equal(canManage({ permissions: 'ROOM_MANAGE' }), false);
  assert.equal(canManage({ permissions: ['RESERVATION_MANAGE'] }), false);
  assert.equal(canManage({ permissions: ['ROOM_MANAGE'] }), true);
});
