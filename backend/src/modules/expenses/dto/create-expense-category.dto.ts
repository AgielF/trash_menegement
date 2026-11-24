import { IsIn, IsString, Length } from 'class-validator';

export class CreateExpenseCategoryDto {
  @IsString()
  @Length(2, 80)
  name: string;

  @IsIn(['barang', 'operasional', 'lainnya'])
  kind: string;
}
