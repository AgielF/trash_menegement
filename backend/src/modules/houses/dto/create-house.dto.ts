import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  IsNotEmpty,
} from 'class-validator';

export class CreateHouseDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama pemilik wajib diisi' })
  ownerName: string;

  @IsString()
  @IsNotEmpty({ message: 'RT tidak boleh kosong' })
  rt: string;

  @IsString()
  @IsNotEmpty({ message: 'Gang tidak boleh kosong' })
  gang: string;

  @IsString()
  @IsOptional()
  addressNote?: string;

  @IsInt()
  @Min(0, { message: 'Iuran minimal 0' })
  @IsOptional()
  defaultFee?: number;

  @IsInt()
  @Min(1, { message: 'Interval minimal 1 hari' })
  @IsOptional()
  intervalDays?: number;

  @IsInt()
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

  @IsUUID()
  @IsOptional()
  areaId?: string;
}
