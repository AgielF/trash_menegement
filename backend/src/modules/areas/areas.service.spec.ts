import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AreasService } from './areas.service';

describe('AreasService.removeArea', () => {
  const tx = {
    house: {
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    areaAssignmentHistory: { deleteMany: jest.fn() },
    areaCollector: { deleteMany: jest.fn() },
    area: { delete: jest.fn() },
  };
  let areaExists = true;
  const prisma = {
    area: {
      findMany: jest.fn(() => (areaExists ? [{ id: 'area-1' }] : [])),
    },
    $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  let service: AreasService;

  beforeEach(() => {
    jest.clearAllMocks();
    areaExists = true;
    service = new AreasService(prisma as unknown as PrismaService);
    tx.house.count.mockResolvedValue(0);
    tx.house.updateMany.mockResolvedValue({ count: 1 });
    tx.areaAssignmentHistory.deleteMany.mockResolvedValue({ count: 0 });
    tx.areaCollector.deleteMany.mockResolvedValue({ count: 0 });
    tx.area.delete.mockImplementation(async () => {
      areaExists = false;
      return { id: 'area-1' };
    });
  });

  it('detaches soft-deleted houses and deletes an area with no active houses', async () => {
    await expect(service.removeArea('area-1')).resolves.toEqual({
      id: 'area-1',
    });
    await expect(service.listAreas()).resolves.toEqual([]);

    expect(tx.house.count).toHaveBeenCalledWith({
      where: { areaId: 'area-1', deletedAt: null },
    });
    expect(tx.house.updateMany).toHaveBeenCalledWith({
      where: { areaId: 'area-1', deletedAt: { not: null } },
      data: { areaId: null },
    });
    expect(tx.areaAssignmentHistory.deleteMany).toHaveBeenCalledWith({
      where: { areaId: 'area-1' },
    });
    expect(tx.areaCollector.deleteMany).toHaveBeenCalledWith({
      where: { areaId: 'area-1' },
    });
    expect(tx.area.delete).toHaveBeenCalledWith({ where: { id: 'area-1' } });
  });

  it('keeps the area when a non-deleted house still references it', async () => {
    tx.house.count.mockResolvedValue(1);

    await expect(service.removeArea('area-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(tx.house.updateMany).not.toHaveBeenCalled();
    expect(tx.areaAssignmentHistory.deleteMany).not.toHaveBeenCalled();
    expect(tx.areaCollector.deleteMany).not.toHaveBeenCalled();
    expect(tx.area.delete).not.toHaveBeenCalled();
  });
});
