import { IsString, IsNotEmpty, IsUUID } from 'class-validator';

export class AssignCollectorDto {
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  collectorId: string;
}
