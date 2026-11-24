import { IsString, Length } from 'class-validator';

export class VoidCashHandoverDto {
  @IsString()
  @Length(1, 500)
  reason: string;
}
