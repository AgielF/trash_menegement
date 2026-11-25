import {
  IsString,
  IsNotEmpty,
  IsIn,
  IsOptional,
  IsUUID,
  IsDateString,
} from 'class-validator';

export class CreateScheduleAdjustmentDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['all', 'area'])
  scope: 'all' | 'area';

  @IsUUID()
  @IsOptional()
  areaId?: string;

  @IsDateString()
  @IsNotEmpty()
  originalDate: string;

  @IsDateString()
  @IsNotEmpty()
  newDate: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(['cuaca', 'libur', 'lainnya'])
  reasonCategory: 'cuaca' | 'libur' | 'lainnya';

  @IsString()
  @IsNotEmpty()
  reasonText: string;
}
