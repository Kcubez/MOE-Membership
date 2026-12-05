import { PaymentProofsController } from './payment-proofs.controller.js';
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { ProgramsService } from './programs.service.js';
import {
  CategoriesController,
  TrainingEventsController,
} from './programs.controller.js';
@Module({
  imports: [PrismaModule, AuthModule],
  providers: [ProgramsService],
  controllers: [
    CategoriesController,
    TrainingEventsController,
    PaymentProofsController,
  ],
})
export class ProgramsModule {}
