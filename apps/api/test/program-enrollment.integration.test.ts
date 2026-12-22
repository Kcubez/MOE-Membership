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
        "UPDATE moe_auth_user SET role='system_admin' WHERE id=$1",
        [superAdmin.user.id],
      );
      await pool.query(
        "UPDATE moe_auth_user SET role='management_admin' WHERE id=ANY($1::text[])",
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
      }).expect(409);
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
      // Today search is event-scoped, private, bounded and accepts member identity formats.
      const searchPath = '/admin/check-in-members?event_id=' + event.id;
      await get(searchPath, member.token).expect(403);
      await get(searchPath, other.token).expect(404);
      await get('/admin/check-in-members', admin.token).expect(400);
      await get(searchPath + '&limit=101', admin.token).expect(400);
      const roster = (await get(searchPath, admin.token).expect(200)).body;
      assert.equal(roster.sessionId, first);
      assert.equal(roster.date, day);
      assert.equal(roster.items.length, 2);
      assert.equal(roster.capacityReached, false);
      const person = roster.items.find(
        (r: { userId: string }) => r.userId === member.user.id,
      );
      assert.equal(person.checkedIn, false);
      for (const search of [
        'Member',
        '09791234604',
        '+959791234604',
        person.memberCode,
      ]) {
        const result = (
          await get(
            searchPath + '&search=' + encodeURIComponent(search),
            admin.token,
          ).expect(200)
        ).body;
        assert.equal(result.items.length, 1);
        assert.equal(result.items[0].userId, member.user.id);
        assert.equal('paymentProofId' in result.items[0], false);
      }
      const page = (await get(searchPath + '&limit=1', admin.token).expect(200))
        .body;
      assert.ok(page.nextCursor);
      const next = (
        await get(
          searchPath + '&limit=1&cursor=' + page.nextCursor,
          admin.token,
        ).expect(200)
      ).body;
      assert.equal(next.items.length, 1);
      assert.notEqual(page.items[0].membershipId, next.items[0].membershipId);
      assert.equal(next.nextCursor, null);
      await pool.query('UPDATE moe_auth_user SET enabled=false WHERE id=$1', [
        second.user.id,
      ]);
      assert.equal(
        (await get(searchPath, admin.token).expect(200)).body.items.length,
        1,
      );
      await pool.query('UPDATE moe_auth_user SET enabled=true WHERE id=$1', [
        second.user.id,
      ]);
      const tomorrow = (
        await write('/admin/training-events', {
          ...eventBody,
          name: 'Future only',
          planVersion: changed.version,
          dates: [{ date: shift(1) }, { date: shift(2) }],
        }).expect(200)
      ).body;
      await get(
        '/admin/check-in-members?event_id=' + tomorrow.id,
        admin.token,
      ).expect(409);
      await write(
        '/sessions/' + tomorrow.occurrences[0].id + '/check-ins',
        {
          requestId: randomUUID(),
          userId: member.user.id,
          reason: 'Cannot backdate',
        },
        admin.token,
      ).expect(409);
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
      // QR/manual share the last-visit lock, replay identity, cancellation and history.
      const manualProgram = (
        await write('/admin/programs', {
          ...programBody,
          name: 'Manual single visit',
          eligibleCount: 1,
        }).expect(200)
      ).body;
      const manualEvent = (
        await write('/admin/training-events', {
          ...eventBody,
          name: 'Manual today',
          planId: manualProgram.id,
          planVersion: manualProgram.version,
          dates: [{ date: day }],
        }).expect(200)
      ).body;
      const manualSession = manualEvent.occurrences[0].id;
      const manualTerm = (
        await write('/admin/enrollments', {
          userId: member.user.id,
          planId: manualProgram.id,
          planVersion: manualProgram.version,
          eventId: manualEvent.id,
          endDate: day,
          paymentMethod: 'Cash',
          reason: 'Manual test',
        }).expect(200)
      ).body;
      const manualPath = '/sessions/' + manualSession + '/check-ins';
      const manualBody = {
        requestId: randomUUID(),
        userId: member.user.id,
        reason: 'QR unavailable at reception',
      };
      await write(manualPath, manualBody, member.token).expect(403);
      await write(manualPath, manualBody, other.token).expect(404);
      await write(
        manualPath,
        { ...manualBody, reason: '' },
        admin.token,
      ).expect(400);
      await write(
        manualPath,
        { ...manualBody, qrPayload: qr1 },
        admin.token,
      ).expect(400);
      const manualResult = (
        await write(manualPath, manualBody, admin.token).expect(200)
      ).body;
      assert.equal(manualResult.membership.remainingVisits, 0);
      assert.equal(
        (await write(manualPath, manualBody, admin.token).expect(200)).body
          .replayed,
        true,
      );
      const different = (
        await write(
          manualPath,
          { ...manualBody, reason: 'Changed operation' },
          admin.token,
        ).expect(409)
      ).body;
      assert.equal(different.code, 'IDEMPOTENCY_CONFLICT');
      const checked = (
        await get(
          '/admin/check-in-members?event_id=' + manualEvent.id,
          admin.token,
        ).expect(200)
      ).body;
      assert.equal(checked.items.length, 1);
      assert.equal(checked.items[0].checkedIn, true);
      assert.equal(checked.items[0].remainingVisits, 0);
      assert.equal(checked.capacityReached, true);
      const history = (
        await get('/admin/attendance?method=manual', admin.token).expect(200)
      ).body.items;
      assert.equal(history.length, 1);
      assert.equal(history[0].method, 'manual');
      const audit = await pool.query(
        'SELECT reason FROM domain_audit WHERE "entityId"=$1 AND action=$2',
        [manualResult.attendanceId, 'attendance.manual_checked_in'],
      );
      assert.equal(audit.rows[0].reason, manualBody.reason);
      const same = (
        await write(
          manualPath,
          { requestId: randomUUID(), qrPayload: qr1 },
          admin.token,
        ).expect(200)
      ).body;
      assert.equal(same.outcome, 'ALREADY_CHECKED_IN');
      await write(
        '/admin/attendance/' + manualResult.attendanceId + '/cancel',
        { reason: 'Retry mixed mode race' },
        admin.token,
      ).expect(200);
      assert.equal(
        (await write(manualPath, manualBody, admin.token).expect(200)).body
          .outcome,
        'CANCELLED',
      );
      const mixed = await Promise.all([
        write(
          manualPath,
          { ...manualBody, requestId: randomUUID() },
          admin.token,
        ),
        write(
          manualPath,
          { requestId: randomUUID(), qrPayload: qr1 },
          admin.token,
        ),
      ]);
      assert.deepEqual(
        mixed.map((r) => r.status),
        [200, 200],
      );
      assert.deepEqual(mixed.map((r) => r.body.outcome).sort(), [
        'ALREADY_CHECKED_IN',
        'CHECKED_IN',
      ]);
      assert.equal(
        (await get('/admin/enrollments/' + manualTerm.id).expect(200)).body
          .usedVisits,
        1,
      );
      await write(
        '/admin/training-events/' + manualEvent.id + '/state',
        {
          version: manualEvent.version,
          status: 'Closed',
          reason: 'End check-in',
        },
        superAdmin.token,
        'patch',
      ).expect(200);
      await get(
        '/admin/check-in-members?event_id=' + manualEvent.id,
        admin.token,
      ).expect(409);
      // A committed operation can be recovered after closing without recording again.
      assert.equal(
        (await write(manualPath, manualBody, admin.token).expect(200)).body
          .replayed,
        true,
      );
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
      await pool.query(
        "UPDATE moe_auth_user SET role='event_admin' WHERE id=$1",
        [other.user.id],
      );
      await get('/sessions/' + first, other.token).expect(200);
      const rosterForEventAdmin = await get(
        '/admin/check-in-members?event_id=' + event.id,
        other.token,
      ).expect(200);
      assert.equal(rosterForEventAdmin.body.sessionId, first);
      await write(
        '/sessions/' + first + '/check-ins',
        { requestId: randomUUID(), qrPayload: qr1 },
        other.token,
      ).expect(200);
      await write(
        '/sessions/' + first + '/check-ins',
        {
          requestId: randomUUID(),
          userId: member.user.id,
          reason: 'Manual test',
        },
        other.token,
      ).expect(200);
      await get('/admin/attendance', other.token).expect(200);
      await get('/sessions/' + manualSession, other.token).expect(404);
      await get(
        '/admin/check-in-members?event_id=' + manualEvent.id,
        other.token,
      ).expect(404);
      await write(
        '/sessions/' + manualSession + '/check-ins',
        { requestId: randomUUID(), qrPayload: qr1 },
        other.token,
      ).expect(404);
      for (const route of [
        '/admin/users',
        '/admin/categories',
        '/admin/programs',
        '/admin/training-events',
        '/admin/enrollments',
      ])
        await get(route, other.token).expect(403);
      await write(
        '/admin/sessions/' + first + '/attendance/backfill',
        {},
        other.token,
      ).expect(403);
      await write(
        '/admin/attendance/' + success.attendanceId + '/cancel',
        { reason: 'Forbidden' },
        other.token,
      ).expect(403);
      await get(
        '/admin/training-events/' + event.id + '/audit',
        other.token,
      ).expect(403);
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
      const customType = (
        await write('/admin/attendance-types', {
          name: 'Webinar ' + randomUUID(),
          description: '',
          locationKind: 'link',
        }).expect(200)
      ).body;
      const multiProgram = (
        await write('/admin/programs', {
          ...programBody,
          name: 'Multi-mode Program',
          categoryId: anotherCategory.id,
          attendanceType: undefined,
          attendanceRates: [
            { typeId: 'Offline', price: '150' },
            { typeId: customType.id, price: '250' },
          ],
        }).expect(200)
      ).body;

      const multiEvent = {
        ...eventBody,
        name: 'Custom mode event',
        planId: multiProgram.id,
        planVersion: multiProgram.version,
        price: undefined,
        venue: undefined,
        meetingLink: 'https://example.com/meeting',
        dates: eventBody.dates.map(({ date }) => ({ date })),
      };
      await write('/admin/training-events', multiEvent).expect(409);
      const customEvent = (
        await write('/admin/training-events', {
          ...multiEvent,
          eventType: customType.id,
        }).expect(200)
      ).body;
      assert.equal(customEvent.price, '250');
      assert.equal(customEvent.attendanceMode.name, customType.name);
      const hybrid = {
        ...multiEvent,
        venue: 'Hall A',
        endTime: '11:00',
        attendanceRates: [
          { typeId: 'Offline', price: '180' },
          { typeId: customType.id, price: '270' },
        ],
        dates: [
          {
            date: day,
            time: '12:00',
            endTime: '13:30',
            meetingLink: 'https://example.com/day1',
          },
          ...multiEvent.dates.slice(1),
        ],
      };
      for (const invalid of [
        { venue: undefined },
        { meetingLink: undefined },
        { endTime: '08:00' },
      ]) {
        await write('/admin/training-events', { ...hybrid, ...invalid }).expect(
          409,
        );
      }
      const hybridEvent = (
        await write('/admin/training-events', hybrid).expect(200)
      ).body;
      assert.equal(hybridEvent.attendanceRates.length, 2);
      assert.equal(hybridEvent.occurrences[0].occurrenceEndTime, '13:30');
      assert.equal(
        hybridEvent.occurrences[0].occurrenceLink,
        'https://example.com/day1',
      );
      const signup = {
        userId: member.user.id,
        planId: multiProgram.id,
        planVersion: multiProgram.version,
        eventId: hybridEvent.id,
        startDate: day,
        endDate: shift(2),
        paymentMethod: 'Cash',
        reason: 'Test hybrid event',
      };
      await write('/admin/enrollments', signup).expect(409);
      await write('/admin/enrollments', {
        ...signup,
        attendanceType: 'Zoom',
      }).expect(409);
      const remote = (
        await write('/admin/enrollments', {
          ...signup,
          attendanceType: customType.id,
        }).expect(200)
      ).body;
      assert.equal(remote.attendanceType, customType.id);
      assert.equal(Number(remote.pricePaid), 270);
      const firstDay = remote.attendanceDates.find(
        (d: { date: string }) => d.date === day,
      );
      assert.equal(firstDay.startTime, '12:00');
      assert.equal(firstDay.endTime, '13:30');
      const perRateProgram = (
        await write('/admin/programs', {
          ...programBody,
          name: 'Per-rate Location Program',
          categoryId: anotherCategory.id,
          attendanceType: undefined,
          attendanceRates: [
            { typeId: 'Offline', price: '200' },
            { typeId: 'Zoom', price: '120' },
            { typeId: customType.id, price: '150' },
          ],
        }).expect(200)
      ).body;
      const perRateEventBody = {
        ...multiEvent,
        name: 'Per-rate Location Event',
        planId: perRateProgram.id,
        planVersion: perRateProgram.version,
        venue: undefined,
        meetingLink: undefined,
        endTime: '11:00',
        attendanceRates: [
          { typeId: 'Offline', price: '210', location: 'Room B, Yangon' },
          {
            typeId: 'Zoom',
            price: '125',
            location: 'https://zoom.us/j/123456',
          },
          {
            typeId: customType.id,
            price: '155',
            location: 'https://meet.google.com/abc-defg-hij',
          },
        ],
        dates: [
          {
            date: day,
            locations: {
              [customType.id]: 'https://meet.google.com/day1-override',
            },
          },
          ...multiEvent.dates.slice(1),
        ],
      };
      await write('/admin/training-events', {
        ...perRateEventBody,
        attendanceRates: [
          { typeId: 'Offline', price: '210', location: 'Room B, Yangon' },
          { typeId: 'Zoom', price: '125', location: 'not-a-url' },
        ],
      }).expect(409);
      await write('/admin/training-events', {
        ...perRateEventBody,
        dates: [
          {
            date: day,
            locations: { unknown_type: 'https://example.com/nope' },
          },
          ...multiEvent.dates.slice(1),
        ],
      }).expect(409);
      const perRateEvent = (
        await write('/admin/training-events', perRateEventBody).expect(200)
      ).body;
      assert.equal(perRateEvent.venue, 'Room B, Yangon');
      assert.equal(perRateEvent.meetingLink, 'https://zoom.us/j/123456');
      assert.equal(
        perRateEvent.attendanceRates.find(
          (r: { typeId: string }) => r.typeId === customType.id,
        )?.location,
        'https://meet.google.com/abc-defg-hij',
      );
      assert.equal(
        perRateEvent.occurrences[0].locations.find(
          (l: { typeId: string }) => l.typeId === customType.id,
        )?.location,
        'https://meet.google.com/day1-override',
      );
      const perRateEnroll = (
        await write('/admin/enrollments', {
          userId: second.user.id,
          planId: perRateProgram.id,
          planVersion: perRateProgram.version,
          eventId: perRateEvent.id,
          attendanceType: customType.id,
          startDate: day,
          endDate: shift(2),
          paymentMethod: 'Cash',
          reason: '',
        }).expect(200)
      ).body;
      const perRateAudit = (
        await get('/admin/enrollments/' + perRateEnroll.id + '/audit').expect(
          200,
        )
      ).body;
      assert.ok(perRateAudit.items[0].reason.trim().length > 0);
      const perRateDay1 = perRateEnroll.attendanceDates.find(
        (d: { date: string }) => d.date === day,
      );
      assert.equal(
        perRateDay1.location,
        'https://meet.google.com/day1-override',
      );
      const perRateDay2 = perRateEnroll.attendanceDates.find(
        (d: { date: string }) => d.date === shift(1),
      );
      assert.equal(
        perRateDay2.location,
        'https://meet.google.com/abc-defg-hij',
      );
      const hourlyProgram = (
        await write('/admin/programs', {
          ...programBody,
          name: 'Six-hour Program',
          categoryId: anotherCategory.id,
          eligibleCount: 6,
          slotUnit: 'hour',
        }).expect(200)
      ).body;
      assert.equal(hourlyProgram.slotUnit, 'hour');
      const hourlyEventBody = {
        ...eventBody,
        name: 'Six-hour session',
        planId: hourlyProgram.id,
        planVersion: hourlyProgram.version,
      };
      await write('/admin/training-events', hourlyEventBody).expect(409);
      const hourlyEvent = (
        await write('/admin/training-events', {
          ...hourlyEventBody,
          dates: [{ date: day }],
        }).expect(200)
      ).body;
      assert.equal(hourlyEvent.durationHours, 6);
      assert.equal(hourlyEvent.occurrences.length, 1);
      const hourlyEnrollmentInput = {
        userId: member.user.id,
        planId: hourlyProgram.id,
        planVersion: hourlyProgram.version,
        eventId: hourlyEvent.id,
        startDate: day,
        endDate: shift(1),
        paymentMethod: 'Cash',
        reason: 'Enroll in one six-hour session',
      };
      await write('/admin/enrollments', {
        ...hourlyEnrollmentInput,
        pricePaid: '1',
      }).expect(409);
      const hourlyEnrollment = (
        await write('/admin/enrollments', {
          ...hourlyEnrollmentInput,
          pricePaid: '1',
          priceChangeReason: 'Approved price adjustment',
        }).expect(200)
      ).body;
      const priceAudit = await pool.query(
        'SELECT "after" FROM domain_audit WHERE "entityId" = $1 AND action = $2',
        [hourlyEnrollment.id, 'membership.assigned'],
      );
      assert.equal(
        priceAudit.rows[0].after.priceChangeReason,
        'Approved price adjustment',
      );
      assert.equal(priceAudit.rows[0].after.originalPrice, hourlyEvent.price);
      assert.equal(hourlyEnrollment.totalVisits, 1);
      const bonusMember = await sign('Bonus Member', '09791234989');
      const bonusEnrollment = (
        await write('/admin/enrollments', {
          ...hourlyEnrollmentInput,
          userId: bonusMember.user.id,
          bonus: true,
          pricePaid: '999',
          paymentMethod: undefined,
        }).expect(200)
      ).body;
      assert.equal(bonusEnrollment.bonus, true);
      assert.equal(bonusEnrollment.pricePaid, '0');
      assert.equal(bonusEnrollment.paymentMethod, null);
      assert.equal(bonusEnrollment.paymentProofId, null);
    } finally {
      await app.close();
      await pool.end();
    }
  },
);
