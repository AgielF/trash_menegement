import { IsString, Length } from 'class-validator';

export class VoidExpenseDto {
  @IsString()
  @Length(1, 500)
  reason: string;
}
