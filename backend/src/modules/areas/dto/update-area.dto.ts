import { IsString, IsOptional, MaxLength, IsBoolean } from 'class-validator';

export class UpdateAreaDto {
  @IsString()
  @IsOptional()
  @MaxLength(50)
  name?: string;

  @IsString()
  @IsOptional()
  routeNotes?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
