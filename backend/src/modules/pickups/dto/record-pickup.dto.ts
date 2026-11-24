import { IsInt, IsOptional, Min } from 'class-validator';

export class RecordPickupDto {
  @IsOptional()
  @IsInt({ message: 'Jumlah karung harus bilangan bulat' })
  @Min(0, { message: 'Jumlah karung minimal 0' })
  bagsCount?: number;

  @IsOptional()
  @IsInt({ message: 'Jumlah karung harus bilangan bulat' })
  @Min(0, { message: 'Jumlah karung minimal 0' })
  sacksCount?: number;

  @IsOptional()
  @IsInt({ message: 'Jumlah karung harus bilangan bulat' })
  @Min(0, { message: 'Jumlah karung minimal 0' })
  sacks_count?: number;

  @IsOptional()
  @IsInt({ message: 'Jumlah karung harus bilangan bulat' })
  @Min(0, { message: 'Jumlah karung minimal 0' })
  jumlah_karung?: number;
}
