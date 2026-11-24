import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator';

export class UpdateExpenseCategoryDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsIn(['barang', 'operasional', 'lainnya'])
  kind?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
