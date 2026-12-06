import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectValidationDto {
  @IsString() @IsNotEmpty({ message: 'Alasan penolakan wajib diisi' }) @MaxLength(500)
  reason: string;
}
