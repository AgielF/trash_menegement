import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateCashHandoverDto {
  @IsString()
  collectorId: string;

  @IsInt()
  @Min(1)
  amount: number;

  @IsOptional()
  @IsDateString()
  handedOverAt?: string;

  @IsOptional()
  @IsString()
  @Length(1, 500)
  note?: string;
}
