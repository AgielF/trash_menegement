import { IsArray, IsUUID, IsOptional, IsString } from 'class-validator';

export class SaveRouteDto {
  @IsArray()
  @IsUUID('4', { each: true })
  orderedHouseIds: string[];

  @IsString()
  @IsOptional()
  routeNotes?: string;
}
