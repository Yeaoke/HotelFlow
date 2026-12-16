import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomPayload, canManage, isRoomImagePath, roomPhotoUrls, validateRoomPhotoSelection } from '../src/hotel.js';

test('hotel form sends current RoomRequest including distinct Wi-Fi and Internet fields', () => {
  const body = roomPayload({ homeType:' Стандарт ', address:' Номер 204 ', price:'4500', latitude:'55.75', longitude:'37.61', hasWifi:'on', hasAirCon:'on', capacity:'2', imageUrl:' /room-images/room-204.webp ' });
  assert.deepEqual(body, {homeType:'Стандарт',address:'Номер 204',price:4500,latitude:55.75,longitude:37.61,hasTV:false,hasInternet:false,hasWifi:true,hasKitchen:false,hasAirCon:true,capacity:2,imageUrl:'/room-images/room-204.webp'});
  assert.ok(Object.values(body).every(value => value !== undefined && value !== null));
});
test('room cards use only photos served from the local images directory', () => {
  assert.equal(isRoomImagePath('/room-images/room-204.JPEG'), true);
  assert.equal(isRoomImagePath('/room-images/../private.png'), false);
  assert.equal(isRoomImagePath('/room-images/diagram.svg'), false);
  assert.equal(isRoomImagePath('https://example.test/room.png'), false);
  assert.equal(isRoomImagePath(null), false);
});
test('catalog prefers uploaded photos and falls back to the legacy photo', () => {
  const roomId = 'c0dd75d5-a354-44a2-a052-63adc8545114';
  const id = '045355a4-87c9-4346-ad3a-2d733091c99e';
  const url = '/rooms/' + roomId + '/photos/' + id;
  const legacy = '/room-images/legacy.jpg';
  assert.deepEqual(roomPhotoUrls({ id: roomId, imageUrl: legacy, photos: [{ id, url }] }), [url]);
  assert.deepEqual(roomPhotoUrls({ id: roomId, imageUrl: legacy, photos: [{ id, url: 'https://other.test/image.png' }] }), [legacy]);
  assert.throws(() => validateRoomPhotoSelection(5, [{name:'room.png',size:100}]));
  assert.throws(() => validateRoomPhotoSelection(0, [{name:'room.svg',size:100}]));
  assert.doesNotThrow(() => validateRoomPhotoSelection(4, [{name:'room.JPG',size:100}]));
});

test('room controls require the permission returned by the API', () => {
  assert.equal(canManage(null), false);
  assert.equal(canManage({ username: 'hotel_admin', role: 'ADMIN' }), false);
  assert.equal(canManage({ permissions: [] }), false);
  assert.equal(canManage({ permissions: 'ROOM_MANAGE' }), false);
  assert.equal(canManage({ permissions: ['RESERVATION_MANAGE'] }), false);
  assert.equal(canManage({ permissions: ['ROOM_MANAGE'] }), true);
});
