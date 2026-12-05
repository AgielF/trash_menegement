import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  IsUUID,
  IsNotEmpty,
} from 'class-validator';

export class UpdateHouseDto {
  @IsString()
  @IsOptional()
  @IsNotEmpty({ message: 'Nama pemilik wajib diisi' })
  ownerName?: string;

  @IsString()
  @IsOptional()
  rt?: string;

  @IsString()
  @IsOptional()
  gang?: string;

  @IsString()
  @IsOptional()
  addressNote?: string;

  @IsInt({ message: 'Iuran harus bilangan bulat (rupiah)' })
  @Min(0, { message: 'Iuran minimal 0' })
  @IsOptional()
  defaultFee?: number;

  @IsInt({ message: 'Interval harus bilangan bulat (hari)' })
  @Min(1, { message: 'Interval minimal 1 hari' })
  @IsOptional()
  intervalDays?: number;

  @IsInt({ message: 'Hari pengambilan harus bilangan bulat (0-6)' })
  @Min(0, { message: 'Hari pengambilan minimal 0 (Minggu)' })
  @Max(6, { message: 'Hari pengambilan maksimal 6 (Sabtu)' })
  @IsOptional()
  pickupDay?: number;

  @IsDateString({}, { message: 'Format tanggal harus ISO (YYYY-MM-DD)' })
  @IsOptional()
  nextDueDate?: string;

  @IsUUID()
  @IsOptional()
  collectorId?: string;
}
