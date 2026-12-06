import { IsOptional, IsString, IsUUID, IsISO8601, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class ListValidationsDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsUUID() collectorId?: string;
  @IsOptional() @IsUUID() areaId?: string;
  @IsOptional() @IsISO8601() startDate?: string;
  @IsOptional() @IsISO8601() endDate?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pageSize?: number = 20;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsString() q?: string;
}
