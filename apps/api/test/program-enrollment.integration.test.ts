import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import request from 'supertest';
import { createApp } from '../src/create-app.js';
import { yangonToday } from '../src/common/domain/rules.js';
test(
  'PostgreSQL category/program/training/enrollment: assigned scope, date selections, immutable allowance, capacity races and refunds',
  { skip: !process.env.AUTH_TEST_DATABASE_URL },
  async () => {
    const url = new URL(process.env.AUTH_TEST_DATABASE_URL!);
    if (
      !['127.0.0.1', 'localhost'].includes(url.hostname) ||
      url.pathname !== '/moe_auth_test'
    )
      throw new Error('Isolated local test database required');
    const maintenance = new Pool({ connectionString: url.toString() });
    if (
      !(
        await maintenance.query(
          "SELECT 1 FROM pg_database WHERE datname='moe_program_test'",
        )
      ).rowCount
    )
      await maintenance.query('CREATE DATABASE moe_program_test');
    await maintenance.end();
    url.pathname = '/moe_program_test';
    process.env.DATABASE_URL = url.toString();
    process.env.DIRECT_URL = url.toString();
    process.env.BETTER_AUTH_SECRET = randomBytes(40).toString('hex');
    process.env.AUTH_BASE_URL = 'http://localhost:3000';
    process.env.WEB_ORIGINS = 'http://localhost:5173';
    execFileSync(
      process.execPath,
      ['../../node_modules/prisma/build/index.js', 'migrate', 'deploy'],
      {
        cwd: fileURLToPath(new URL('..', import.meta.url)),
        env: process.env,
        stdio: 'pipe',
      },
    );
    const pool = new Pool({ connectionString: url.toString() });
    await pool.query(
      'TRUNCATE payment_proofs,categories,training_events,domain_audit,plans,memberships,moe_auth_user CASCADE',
    );
    const { app } = await createApp();
    await app.init();
    const api = request(app.getHttpServer());
    const sign = async (name: string, phone: string) => {
      await pool.query('DELETE FROM moe_auth_rate_limit');
      return (
        await api
          .post('/api/v1/auth/signup')
          .set('X-MOE-Client', 'mobile')
          .send({ name, phone, password: 'testing-password-123' })
          .expect(200)
      ).body;
    };
    try {
      const superAdmin = await sign('Super', '09791234601'),
        admin = await sign('Assigned', '09791234602'),
        other = await sign('Other', '09791234603'),
        member = await sign('Member', '09791234604'),
        second = await sign('Second', '09791234605');
      await pool.query(
        "UPDATE moe_auth_user SET role='super_admin' WHERE id=$1",
        [superAdmin.user.id],
      );
      await pool.query(
        "UPDATE moe_auth_user SET role='admin' WHERE id=ANY($1::text[])",
        [[admin.user.id, other.user.id]],
      );
      const get = (path: string, token = superAdmin.token) =>
        api.get('/api/v1' + path).set('Authorization', 'Bearer ' + token);
      const write = (
        path: string,
        body: object,
        token = superAdmin.token,
        method: 'post' | 'patch' | 'put' = 'post',
      ) =>
        api[method]('/api/v1' + path)
          .set('Authorization', 'Bearer ' + token)
          .set('X-MOE-Client', 'mobile')
          .send(body);
      const category = (
        await write('/admin/categories', {
          name: 'Founder',
          description: 'Category helper',
        }).expect(200)
      ).body;
      await write('/admin/categories', {
        name: ' founder ',
        description: '',
      }).expect(409);
      await write('/admin/categories', { name: 'X' }, member.token).expect(403);
      const programBody = {
        name: 'Training Program',
        description: 'Training',
        benefits: '',
        categoryId: category.id,
        programType: 'Training and Event',
        attendanceType: 'Offline',
        eligibleCount: 3,
        price: '100.50',
        status: 'Active',
        reason: 'Test setup',
      };
      const program = (await write('/admin/programs', programBody).expect(200))
        .body;
      await write('/admin/programs', {
        ...programBody,
        name: 'Bad',
        eligibleCount: 0,
      }).expect(400);
      await write('/admin/programs', {
        ...programBody,
        name: 'Bad',
        price: '1.001',
      }).expect(400);
      await write('/admin/programs', programBody).expect(409);
      const day = yangonToday(),
        shift = (n: number) =>
          new Date(Date.parse(day + 'T12:00Z') + n * 86400000)
            .toISOString()
            .slice(0, 10);
      const eventBody = {
        name: 'Training A',
        planId: program.id,
        planVersion: program.version,
        categoryId: category.id,
        eventTime: '09:00',
        price: '200.75',
        venue: 'MOE',
        capacity: 1,
        status: 'Open',
        staffIds: [admin.user.id],
        dates: [
          { date: day },
          { date: shift(1), address: 'Annex', time: '10:30' },
          { date: shift(2) },
        ],
        reason: 'Test dates',
      };
      await write('/admin/training-events', {
        ...eventBody,
        dates: [{ date: day }, { date: day }, { date: shift(2) }],
      }).expect(400);
      await write('/admin/training-events', {
        ...eventBody,
        dates: [{ date: day }],
      }).expect(409);
      await write('/admin/training-events', {
        ...eventBody,
        venue: undefined,
        eventType: 'Zoom',
      }).expect(400);
      await write('/admin/training-events', eventBody, other.token).expect(409);
      const event = (
        await write('/admin/training-events', eventBody).expect(200)
      ).body;
      const duplicate = (
        await write('/admin/training-events', {
          ...eventBody,
          name: 'Training B',
          staffIds: [other.user.id],
          dates: [{ date: day }, { date: shift(3) }, { date: shift(4) }],
        }).expect(200)
      ).body;
      const ids = event.occurrences.map((o: { id: string }) => o.id);
      const first = event.occurrences.find(
        (o: { meetupDate: string }) => o.meetupDate.slice(0, 10) === day,
      ).id;
      const duplicateDay = duplicate.occurrences.find(
        (o: { meetupDate: string }) => o.meetupDate.slice(0, 10) === day,
      ).id;
      assert.equal(
        (await get('/admin/training-events', admin.token).expect(200)).body
          .items.length,
        1,
      );
      assert.equal(
        (await get('/sessions', admin.token).expect(200)).body.items.length,
        3,
      );
      await get('/sessions/' + duplicateDay, admin.token).expect(404);
      await write(
        '/admin/training-events/' + duplicate.id + '/state',
        { version: 1, status: 'Closed', reason: 'Forbidden' },
        admin.token,
        'patch',
      ).expect(404);
      const enrollmentBody = {
        userId: member.user.id,
        planId: program.id,
        planVersion: program.version,
        eventId: event.id,
        endDate: shift(2),
        paymentMethod: 'Cash',
        occurrenceIds: ids,
        notes: 'Internal note',
        paymentReference: 'Internal reference',
        reason: 'Enrollment',
      };
      await write('/admin/enrollments', {
        ...enrollmentBody,
        totalVisits: 99,
      }).expect(409);
      await write('/admin/enrollments', {
        ...enrollmentBody,
        occurrenceIds: [first, duplicateDay],
      }).expect(409);
      await write(
        '/admin/enrollments',
        { ...enrollmentBody, occurrenceIds: [duplicateDay] },
        admin.token,
      ).expect(409);
      const enrollment = (
        await write('/admin/enrollments', enrollmentBody, admin.token).expect(
          200,
        )
      ).body;
      assert.deepEqual(
        (
          await get('/admin/enrollments/' + enrollment.id, other.token).expect(
            200,
          )
        ).body.attendanceDates,
        [],
      );
      assert.equal(enrollment.totalVisits, 3);
      assert.equal(enrollment.startDate, day);
      assert.equal(enrollment.endDate, shift(2));
      assert.equal(enrollment.pricePaid, '200.75');
      await write('/admin/enrollments', enrollmentBody).expect(409);
      const own = (
        await get('/members/me/enrollments', member.token).expect(200)
      ).body.items[0];
      assert.equal('notes' in own, false);
      assert.equal('paymentReference' in own, false);
      const changed = (
        await write(
          '/admin/programs/' + program.id,
          { ...programBody, eligibleCount: 2, version: program.version },
          superAdmin.token,
          'patch',
        ).expect(200)
      ).body;
      assert.equal(
        (await get('/admin/enrollments/' + enrollment.id).expect(200)).body
          .totalVisits,
        3,
      );
      await write(
        '/admin/enrollments/' + enrollment.id,
        {
          startDate: day,
          endDate: shift(2),
          totalVisits: 2,
          version: enrollment.version,
          reason: 'Override',
        },
        superAdmin.token,
        'patch',
      ).expect(409);
      const secondTerm = (
        await write('/admin/enrollments', {
          ...enrollmentBody,
          userId: second.user.id,
          planVersion: changed.version,
          occurrenceIds: [first],
        }).expect(200)
      ).body;
      assert.equal(secondTerm.totalVisits, 2);
      const qr1 = (await get('/members/me/qr', member.token).expect(200)).body
          .payload,
        qr2 = (await get('/members/me/qr', second.token).expect(200)).body
          .payload;
      await write(
        '/sessions/' + first + '/check-ins',
        { requestId: randomUUID(), qrPayload: qr1 },
        other.token,
      ).expect(404);
      const race = await Promise.all([
        write(
          '/sessions/' + first + '/check-ins',
          { requestId: randomUUID(), qrPayload: qr1 },
          admin.token,
        ),
        write(
          '/sessions/' + first + '/check-ins',
          { requestId: randomUUID(), qrPayload: qr2 },
          admin.token,
        ),
      ]);
      assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
      assert.equal(race.find((r) => r.status === 409)!.body.code, 'EVENT_FULL');
      const success = race.find((r) => r.status === 200)!.body;
      await write(
        '/admin/attendance/' + success.attendanceId + '/cancel',
        { reason: 'Forbidden' },
        other.token,
      ).expect(404);
      const refund = await write(
        '/admin/attendance/' + success.attendanceId + '/cancel',
        { reason: 'Refund' },
        admin.token,
      ).expect(200);
      assert.equal(refund.body.refundApplied, true);
      assert.equal(
        (
          await write(
            '/admin/attendance/' + success.attendanceId + '/cancel',
            { reason: 'Repeat' },
            admin.token,
          ).expect(200)
        ).body.refundApplied,
        false,
      );
      await write(
        '/sessions/' + first + '/check-ins',
        { requestId: randomUUID(), qrPayload: qr1 },
        admin.token,
      ).expect(200);
      assert.equal(
        (await get('/admin/attendance', other.token).expect(200)).body.items
          .length,
        0,
      );
      // Category-scoped uniqueness; the same program name in another category is permitted.
      const anotherCategory = (
        await write('/admin/categories', { name: 'Another category' }).expect(
          200,
        )
      ).body;
      await write('/admin/programs', {
        ...programBody,
        categoryId: anotherCategory.id,
      }).expect(200);
      await write('/admin/training-events', {
        ...eventBody,
        categoryId: anotherCategory.id,
      }).expect(409);
      assert.equal(event.price, '200.75');
      assert.equal(event.eventType, 'Offline');
      assert.equal(event.occurrences[0].occurrenceTime, '09:00');
      assert.equal(event.occurrences[1].occurrenceTime, '10:30');
      assert.equal(event.occurrences[1].occurrenceAddress, 'Annex');
      for (const type of ['Membership', 'Advisor']) {
        const p = (
          await write('/admin/programs', {
            ...programBody,
            name: type,
            programType: type,
          }).expect(200)
        ).body;
        const ev = (
          await write('/admin/training-events', {
            ...eventBody,
            name: type + ' event',
            planId: p.id,
            planVersion: p.version,
          }).expect(200)
        ).body;
        const input = {
          userId: member.user.id,
          planId: p.id,
          planVersion: p.version,
          startDate: day,
          endDate: shift(10),
          paymentMethod: 'Cash',
          reason: 'Event required for all types',
        };
        await write('/admin/enrollments', input).expect(400);
        await write('/admin/enrollments', {
          ...input,
          eventId: ev.id,
          occurrenceIds: [first],
        }).expect(409);
        const created = (
          await write('/admin/enrollments', {
            ...input,
            eventId: ev.id,
            occurrenceIds: [],
          }).expect(200)
        ).body;
        assert.equal(created.totalVisits, 3);
        assert.equal(created.occurrenceIds.length, 3);
        assert.equal(created.eventId, ev.id);
        const occurrence = ev.occurrences.find(
          (o: { meetupDate: string }) => o.meetupDate.slice(0, 10) === day,
        );
        await write(
          '/sessions/' + occurrence.id + '/check-ins',
          { requestId: randomUUID(), qrPayload: qr1 },
          admin.token,
        ).expect(200);
      }
      const bankProgram = (
        await write('/admin/programs', {
          ...programBody,
          name: 'Transfer program',
          attendanceType: 'Zoom',
        }).expect(200)
      ).body;
      const bankEvent = (
        await write('/admin/training-events', {
          ...eventBody,
          name: 'Zoom event',
          planId: bankProgram.id,
          planVersion: bankProgram.version,
          venue: undefined,
          meetingLink: 'https://example.com/meeting',
          price: '500.00',
          dates: [
            { date: day },
            { date: shift(1), address: 'https://example.com/second' },
            { date: shift(2) },
          ],
        }).expect(200)
      ).body;
      assert.equal(bankEvent.eventType, 'Zoom');
      assert.equal(bankEvent.venue, null);
      const bankInput = {
        userId: second.user.id,
        planId: bankProgram.id,
        planVersion: bankProgram.version,
        eventId: bankEvent.id,
        endDate: shift(2),
        paymentMethod: 'Bank Transfer',
        reason: 'Payment proof',
      };
      await write('/admin/enrollments', bankInput).expect(409);
      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZt8AAAAASUVORK5CYII=',
        'base64',
      );
      const upload = (data: Buffer, token = superAdmin.token) =>
        api
          .post('/api/v1/admin/payment-proofs')
          .set('Authorization', 'Bearer ' + token)
          .set('X-MOE-Client', 'mobile')
          .attach('file', data, {
            filename: 'screenshot.png',
            contentType: 'image/png',
          });
      await upload(png, member.token).expect(403);
      await upload(Buffer.from('<svg><script>alert(1)</script></svg>')).expect(
        415,
      );
      await upload(Buffer.alloc(2 * 1024 * 1024 + 1)).expect(413);
      const proof = (await upload(png).expect(200)).body;
      assert.equal(proof.mimeType, 'image/png');
      assert.equal('data' in proof, false);
      await get('/admin/payment-proofs/' + proof.id, member.token).expect(403);
      await get('/admin/payment-proofs/' + proof.id, other.token).expect(404);
      const image = await get('/admin/payment-proofs/' + proof.id).expect(200);
      assert.match(image.headers['cache-control'], /no-store/);
      assert.match(image.headers['content-type'], /image\/png/);
      await write(
        '/admin/enrollments',
        { ...bankInput, paymentProofId: proof.id },
        admin.token,
      ).expect(409);
      await write('/admin/enrollments', {
        ...bankInput,
        paymentMethod: 'Cash',
        paymentProofId: proof.id,
      }).expect(409);
      const paid = (
        await write('/admin/enrollments', {
          ...bankInput,
          paymentProofId: proof.id,
        }).expect(200)
      ).body;
      assert.equal(paid.pricePaid, '500');
      assert.equal(paid.occurrenceIds.length, 3);
      assert.equal(paid.startDate, day);
      await get('/admin/payment-proofs/' + proof.id, other.token).expect(200);
      await write('/admin/enrollments', {
        ...bankInput,
        userId: member.user.id,
        paymentProofId: proof.id,
      }).expect(409);
      const ownedPaid = (
        await get('/members/me/enrollments/' + paid.id, second.token).expect(
          200,
        )
      ).body;
      assert.equal('paymentProofId' in ownedPaid, false);
      await get(
        '/admin/training-events/' + event.id + '/audit',
        admin.token,
      ).expect(403);
      const reassigned = (
        await write(
          '/admin/training-events/' + event.id + '/admins',
          {
            staffIds: [other.user.id],
            version: event.version,
            reason: 'Hand over all dates',
          },
          superAdmin.token,
          'put',
        ).expect(200)
      ).body;
      assert.equal(reassigned.version, event.version + 1);
      await get('/sessions/' + first, admin.token).expect(404);
      await get('/sessions/' + first, other.token).expect(200);
      await write(
        '/admin/training-events/' + event.id + '/admins',
        { staffIds: [admin.user.id], version: event.version, reason: 'Stale' },
        superAdmin.token,
        'put',
      ).expect(409);
      assert.equal(
        (await get('/admin/training-events/' + event.id + '/audit').expect(200))
          .body.items.length,
        2,
      );
      // PostgreSQL guards enforce snapshot immutability even outside the API.
      await assert.rejects(
        pool.query('UPDATE memberships SET "totalVisits"=50 WHERE id=$1', [
          enrollment.id,
        ]),
        /snapshot is immutable/,
      );
      await pool.query('UPDATE categories SET active=false WHERE id=$1', [
        category.id,
      ]);
      await write('/admin/programs', {
        ...programBody,
        name: 'Inactive category',
      }).expect(409);
    } finally {
      await app.close();
      await pool.end();
    }
  },
);
