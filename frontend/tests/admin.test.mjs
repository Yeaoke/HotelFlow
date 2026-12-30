import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAdminApi } from '../src/admin-api.js';
import { createClient } from '../src/api.js';
import { reservationActions } from '../src/staff.js';
import { today } from '../src/utils.js';

test('staff actions use the current controller paths and send authentication', async () => {
  const calls = [];
  const admin = createAdminApi({ request: async (...args) => { calls.push(args); } });
  const room = { address: 'Номер 101', hasWifi: false };
  const profile = { firstname: 'Анна', lastname: null, phoneNumber: '+79991234567' };
  await admin.list('rooms', 0);
  await admin.get('rooms', 'room-id');
  await admin.saveRoom(room);
  await admin.saveRoom(room, 'room-id');
  await admin.remove('rooms', 'room-id');
  await admin.list('reservations', 2, { view: 'archive', status: 'COMPLETED', checkIn: '2030-01-03', checkOut: '', roomId: 'room-id' });
  await admin.get('reservations', 'reservation-id');
  await admin.updateStatus('reservation-id', 'COMPLETED');
  await admin.list('users', 0);
  await admin.get('users', 'user-id');
  await admin.updateUser('user-id', profile);
  await admin.remove('users', 'user-id');
  await admin.list('reviews', 0, { reservationId: 'reservation-id' });
  await admin.get('reviews', 'review-id');
  await admin.remove('reviews', 'review-id');
  assert.deepEqual(calls, [
    ['/admin/rooms?page=0&size=20', { auth: true }],
    ['/admin/rooms/room-id', { auth: true }],
    ['/admin/rooms/createRoom', { method: 'POST', auth: true, body: room }],
    ['/admin/rooms/updateRoom?roomId=room-id', { method: 'PUT', auth: true, body: room }],
    ['/admin/rooms/room-id', { method: 'DELETE', auth: true }],
    ['/admin/reservations?page=2&size=20&view=archive&status=COMPLETED&checkIn=2030-01-03&roomId=room-id', { auth: true }],
    ['/admin/reservations/reservation-id', { auth: true }],
    ['/admin/reservations/updateReservationStatus?reservationId=reservation-id&status=COMPLETED', { method: 'POST', auth: true }],
    ['/admin/users?page=0&size=20', { auth: true }],
    ['/admin/users/user-id', { auth: true }],
    ['/admin/users/user-id', { method: 'PUT', auth: true, body: profile }],
    ['/admin/users/user-id', { method: 'DELETE', auth: true }],
    ['/admin/reviews?page=0&size=20&reservationId=reservation-id', { auth: true }],
    ['/admin/reviews/review-id', { auth: true }],
    ['/admin/reviews/review-id', { method: 'DELETE', auth: true }]
  ]);
});

test('saving room photos sends JSON and files together with a browser-generated multipart boundary', async () => {
  const calls = [];
  const tokens = new Map();
  const client = createClient({
    baseUrl: 'https://hotel.test',
    storage: {
      getItem: key => tokens.get(key),
      setItem: (key, value) => tokens.set(key, value),
      removeItem: key => tokens.delete(key)
    },
    fetcher: async (url, options) => {
      if (url.endsWith('/auth/login')) return Response.json({ accessToken: 'access', refreshToken: 'refresh' });
      calls.push(new Request(url, options));
      return Response.json({ id: 'room-id' });
    }
  });
  const admin = createAdminApi(client);
  const photo = new File(['test bytes'], 'room.png', { type: 'image/png' });
  await client.login({ username: 'admin', password: 'password' });
  await admin.saveRoom({ address: 'Номер 101' }, 'room-id', [photo], ['previous']);
  const request = calls[0];
  assert.equal(request.method, 'PUT');
  assert.equal(request.headers.get('authorization'), 'Bearer access');
  assert.match(request.headers.get('content-type'), /^multipart\/form-data; boundary=/);
  const body = await request.formData();
  assert.equal(body.get('room').type, 'application/json');
  assert.deepEqual(JSON.parse(await body.get('room').text()), { address: 'Номер 101' });
  assert.equal(body.get('photos').name, 'room.png');
  assert.equal(await body.get('photos').text(), 'test bytes');
  assert.deepEqual(body.getAll('removedPhotoIds'), ['previous']);
});

test('booking dates use the hotel calendar across midnight in Moscow', () => {
  assert.equal(today(new Date('2030-01-03T20:59:59Z')), '2030-01-03');
  assert.equal(today(new Date('2030-01-03T21:00:00Z')), '2030-01-04');
});

test('staff booking actions respect the current status policy and date boundaries', () => {
  const day = '2030-01-04';
  const current = { startDate: day, endDate: '2030-01-06' };
  const past = { startDate: '2030-01-02', endDate: day };
  assert.deepEqual(reservationActions({ ...current, status: 'PENDING' }, day), []);
  assert.deepEqual(reservationActions({ ...current, status: 'REQUESTED' }, day), ['APPROVED', 'CANCELED']);
  assert.deepEqual(reservationActions({ ...current, status: 'APPROVED' }, day), ['CANCELED']);
  assert.deepEqual(reservationActions({ ...past, status: 'APPROVED' }, day), ['COMPLETED']);
  assert.deepEqual(reservationActions({ ...past, status: 'ACTIVE' }, day), ['COMPLETED']);
  assert.deepEqual(reservationActions({ ...past, status: 'REQUESTED' }, day), []);
  assert.deepEqual(reservationActions({ ...current, startDate: past.startDate, status: 'APPROVED' }, day), []);
  assert.deepEqual(reservationActions({ ...current, status: 'COMPLETED' }, day), []);
  assert.deepEqual(reservationActions({ ...current, status: 'CANCELED' }, day), []);
  assert.deepEqual(reservationActions({ ...current, status: 'FREE' }, day), []);
});
