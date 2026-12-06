import { IsOptional, IsString, IsUUID, IsISO8601, IsInt, Min } from 'class-validator';

export class ListValidationsDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsUUID() collectorId?: string;
  @IsOptional() @IsUUID() areaId?: string;
  @IsOptional() @IsISO8601() startDate?: string;
  @IsOptional() @IsISO8601() endDate?: string;
  @IsOptional() @IsInt() @Min(1) page?: number;
  @IsOptional() @IsInt() @Min(1) pageSize?: number;
}
