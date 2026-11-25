import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { addDaysWib, getTodayWib } from '../src/common/utils/wib-date.util';

const prisma = new PrismaClient();

async function main() {
  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    update: {},
    create: { name: 'admin' },
  });
  const collectorRole = await prisma.role.upsert({
    where: { name: 'collector' },
    update: {},
    create: { name: 'collector' },
  });

  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@bersihku.com' },
    update: {
      fullName: 'Admin Utama',
      passwordHash: adminPasswordHash,
      status: 'approved',
      approvedAt: new Date(),
    },
    create: {
      fullName: 'Admin Utama',
      email: 'admin@bersihku.com',
      passwordHash: adminPasswordHash,
      status: 'approved',
      approvedAt: new Date(),
    },
  });

  const collectorPasswordHash = await bcrypt.hash('password123', 10);
  const collectorData = [
    { fullName: 'Agiel', email: 'agiel@example.com' },
    { fullName: 'Budi', email: 'budi@example.com' },
    { fullName: 'Citra', email: 'citra@example.com' },
  ];
  const collectors: { id: string; fullName: string; email: string }[] = [];
  for (const data of collectorData) {
    const collector = await prisma.user.upsert({
      where: { email: data.email },
      update: {
        fullName: data.fullName,
        passwordHash: collectorPasswordHash,
        status: 'approved',
        approvedById: admin.id,
        approvedAt: new Date(),
      },
      create: {
        fullName: data.fullName,
        email: data.email,
        passwordHash: collectorPasswordHash,
        status: 'approved',
        approvedById: admin.id,
        approvedAt: new Date(),
      },
    });
    collectors.push({ id: collector.id, fullName: data.fullName, email: data.email });
  }

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
    update: {},
    create: { userId: admin.id, roleId: adminRole.id },
  });
  for (const collector of collectors) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: collector.id, roleId: collectorRole.id } },
      update: {},
      create: { userId: collector.id, roleId: collectorRole.id },
    });
  }

  await prisma.setting.upsert({
    where: { key: 'kasbon_limit_amount' },
    update: { value: '10000', updatedBy: admin.id },
    create: {
      key: 'kasbon_limit_amount',
      value: '10000',
      updatedBy: admin.id,
    },
  });

  // Create Areas RT 01, RT 02, RT 03 (Multi-Collector: via pivot AreaCollector)
  const area =
    (await prisma.area.findUnique({ where: { name: 'RT 01' } })) ??
    (await prisma.area.create({ data: { name: 'RT 01', isActive: true } }));
  const area2 =
    (await prisma.area.findUnique({ where: { name: 'RT 02' } })) ??
    (await prisma.area.create({ data: { name: 'RT 02', isActive: true } }));
  const area3 =
    (await prisma.area.findUnique({ where: { name: 'RT 03' } })) ??
    (await prisma.area.create({ data: { name: 'RT 03', isActive: true } }));

  // Assignment via pivot (Multi-Collector):
  // RT 01: Agiel + Budi (mencoba multi-collector); RT 02: Citra; RT 03: kosong.
  for (const c of [collectors[0]!, collectors[1]!]) {
    await prisma.areaCollector.upsert({
      where: { areaId_collectorId: { areaId: area.id, collectorId: c.id } },
      update: {},
      create: { areaId: area.id, collectorId: c.id },
    });
  }
  await prisma.areaCollector.upsert({
    where: { areaId_collectorId: { areaId: area2.id, collectorId: collectors[2]!.id } },
    update: {},
    create: { areaId: area2.id, collectorId: collectors[2]!.id },
  });

  // Create area assignment history
  await prisma.areaAssignmentHistory.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-4000-8000-000000000001',
      areaId: area.id,
      collectorId: collectors[0]!.id,
      startedAt: new Date(),
      changedBy: admin.id,
    },
  });

  const today = getTodayWib();
  const tomorrow = addDaysWib(today, 1);
  // Rumah 1 (Ibu Siti) → RT 02. Rumah 2 (Pak Lurah) → RT 01.
  const houses = [
    {
      id: 'a1400000-0000-4000-8000-000000000001',
      ownerName: 'Ibu Siti',
      rt: '02',
      gang: 'Gang Mawar',
      areaId: area2.id,
      nextDueDate: today,
      routeOrder: 1,
    },
    {
      id: 'a1400000-0000-4000-8000-000000000003',
      ownerName: 'Pak Lurah',
      rt: '01',
      gang: 'Gang Kenanga',
      areaId: area.id,
      nextDueDate: tomorrow,
      routeOrder: 2,
    },
  ];

  for (const house of houses) {
    // Petugas otomatis: ambil petugas pertama di RT tersebut (bisa null jika belum ada).
    const firstPivot = await prisma.areaCollector.findFirst({
      where: { areaId: house.areaId },
      orderBy: { createdAt: 'asc' },
      select: { collectorId: true },
    });
    const collectorId: string | undefined = firstPivot?.collectorId ?? undefined;
    await prisma.house.upsert({
      where: { id: house.id },
      update: {
        ownerName: house.ownerName,
        rt: house.rt,
        gang: house.gang,
        collectorId,
        areaId: house.areaId,
        routeOrder: house.routeOrder,
        defaultFee: 5000,
        nextDueDate: house.nextDueDate,
        isActive: true,
      },
      create: {
        ...house,
        collectorId,
        defaultFee: 5000,
        isActive: true,
      },
    });
  }

  await prisma.pickupRecord.upsert({
    where: { houseId_dueDate: { houseId: houses[0].id, dueDate: today } },
    update: {
      collectorId: collectors[0]!.id,
      pickupStatus: 'belum_diambil',
      bagsCount: null,
      feeAmount: 5000,
      paymentStatus: 'belum_bayar',
      pickedAt: null,
    },
    create: {
      houseId: houses[0].id,
      collectorId: collectors[0]!.id,
      dueDate: today,
      pickupStatus: 'belum_diambil',
      feeAmount: 5000,
      paymentStatus: 'belum_bayar',
    },
  });

  await prisma.pickupRecord.upsert({
    where: { houseId_dueDate: { houseId: houses[1].id, dueDate: today } },
    update: {
      collectorId: collectors[0]!.id,
      pickupStatus: 'sudah_diambil',
      pickedAt: new Date(),
      bagsCount: 3,
      feeAmount: 5000,
      paymentStatus: 'belum_bayar',
    },
    create: {
      houseId: houses[1].id,
      collectorId: collectors[0]!.id,
      dueDate: today,
      pickupStatus: 'sudah_diambil',
      pickedAt: new Date(),
      bagsCount: 3,
      feeAmount: 5000,
      paymentStatus: 'belum_bayar',
    },
  });

  console.log('Seeder selesai: roles, users, settings, area, houses, dan tagihan siap.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
