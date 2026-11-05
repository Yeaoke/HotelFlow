import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomPayload, canManage } from '../src/hotel.js';

test('hotel form sends current RoomRequest including distinct Wi-Fi and Internet fields', () => {
  const body = roomPayload({ homeType:' Стандарт ', address:' Номер 204 ', price:'4500', latitude:'55.75', longitude:'37.61', hasWifi:'on', hasAirCon:'on' });
  assert.deepEqual(body, {homeType:'Стандарт',address:'Номер 204',price:4500,latitude:55.75,longitude:37.61,hasTV:false,hasInternet:false,hasWifi:true,hasKitchen:false,hasAirCon:true});
  assert.ok(Object.values(body).every(value => value !== undefined && value !== null));
});
test('management controls are hidden from guests and ordinary accounts by default', () => {
  assert.equal(canManage(null), false);
  assert.equal(canManage({username:'guest'}), false);
  assert.equal(canManage({username:'guest'}, {managerUsernames:['manager']}), false);
  assert.equal(canManage({username:'manager'}, {managerUsernames:['manager']}), true);
});
