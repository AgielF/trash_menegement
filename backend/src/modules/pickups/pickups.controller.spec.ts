import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { PickupsController } from './pickups.controller';
import { PickupsService } from './pickups.service';

describe('PickupsController', () => {
  let controller: PickupsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PickupsController],
      providers: [
        { provide: PickupsService, useValue: {} },
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    controller = module.get<PickupsController>(PickupsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
