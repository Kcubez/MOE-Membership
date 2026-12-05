import {
  Controller,
  Post,
  Get,
  Param,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  UseFilters,
  Inject,
  HttpCode,
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
  HttpException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  SessionGuard,
  type AuthenticatedRequest,
} from '../auth/session.guard.js';
import { AdminGuard } from '../auth/roles.guard.js';
import { DomainExceptionFilter } from '../common/domain/errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertWrite } from '../common/domain/access.js';
export const MAX_PROOF_BYTES = 2 * 1024 * 1024;
export function proofMime(data: Buffer) {
  if (
    data.length >= 24 &&
    data
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    data.toString('ascii', 12, 16) === 'IHDR'
  ) {
    const w = data.readUInt32BE(16),
      h = data.readUInt32BE(20);
    if (w > 0 && h > 0 && w <= 12000 && h <= 12000) return 'image/png';
  }
  if (data.length >= 4 && data[0] === 255 && data[1] === 216 && data[2] === 255)
    return 'image/jpeg';
  if (
    data.length >= 16 &&
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(data.toString('ascii', 12, 16))
  )
    return 'image/webp';
  throw new UnsupportedMediaTypeException(
    'Use a PNG, JPEG or WebP screenshot.',
  );
}
@Controller('admin/payment-proofs')
@UseGuards(SessionGuard, AdminGuard)
@UseFilters(DomainExceptionFilter)
export class PaymentProofsController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  @Post()
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_PROOF_BYTES, files: 1, fields: 0 },
    }),
  )
  async upload(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file?: { buffer: Buffer; size: number },
  ) {
    if (!file?.buffer?.length)
      throw new BadRequestException('Choose a screenshot.');
    if (file.buffer.length > MAX_PROOF_BYTES)
      throw new PayloadTooLargeException(
        'Screenshot must be 2 MiB or smaller.',
      );
    const mimeType = proofMime(file.buffer);
    return this.db.client.$transaction(async (tx) => {
      await assertWrite(tx, req.actor);
      const count = await tx.paymentProof.count({
        where: {
          uploaderId: req.actor.id,
          createdAt: { gte: new Date(Date.now() - 86400000) },
        },
      });
      if (count >= 30)
        throw new HttpException(
          'Payment screenshot upload limit reached. Try again later.',
          429,
        );
      return tx.paymentProof.create({
        data: {
          uploaderId: req.actor.id,
          mimeType,
          size: file.buffer.length,
          data: Uint8Array.from(file.buffer),
        },
        select: { id: true, mimeType: true, size: true },
      });
    });
  }
  @Get(':id') async read(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const proof = await this.db.client.paymentProof.findFirst({
      where: {
        id,
        OR: [{ uploaderId: req.actor.id }, { membership: { isNot: null } }],
      },
    });
    if (!proof) throw new NotFoundException();
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', proof.mimeType);
    res.setHeader(
      'Content-Disposition',
      'inline; filename="payment-screenshot"',
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(Buffer.from(proof.data));
  }
}
