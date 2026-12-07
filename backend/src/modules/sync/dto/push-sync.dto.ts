import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export interface SyncSubmissionPayload {
  id: string;
  attemptNo: number;
  declaredBags: number;
  clientCapturedAt: string;
  photoSha256: string;
}

export interface SyncItem {
  id?: string;
  ownerName?: string;
  rt?: string;
  gang?: string;
  addressNote?: string;
  defaultFee?: number;
  intervalDays?: number;
  nextDueDate?: string;
  isActive?: boolean;
  houseId?: string;
  dueDate?: string;
  bagsCount?: number;
  pickedAt?: string;
  paymentStatus?: string;
  recordId?: string;
  amount?: number;
  feeAmount?: number;
  paidAt?: string;
  note?: string;
  pickupStatus?: string;
  submission?: Partial<SyncSubmissionPayload>;
}

export class SyncSubmissionPayloadDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsInt()
  attemptNo?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  declaredBags?: number;

  @IsOptional()
  @IsString()
  clientCapturedAt?: string;

  @IsOptional()
  @IsString()
  photoSha256?: string;
}

/** DTO runtime sinkronisasi yang diterima dari perangkat offline. */
export class SyncItemDto implements SyncItem {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsString()
  rt?: string;

  @IsOptional()
  @IsString()
  gang?: string;

  @IsOptional()
  @IsString()
  addressNote?: string;

  @IsOptional()
  @IsInt()
  defaultFee?: number;

  @IsOptional()
  @IsInt()
  intervalDays?: number;

  @IsOptional()
  @IsString()
  nextDueDate?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  houseId?: string;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  pickupStatus?: string;

  @IsOptional()
  @IsString()
  pickedAt?: string;

  @IsOptional()
  @IsInt()
  bagsCount?: number;

  @IsOptional()
  @IsInt()
  feeAmount?: number;

  @IsOptional()
  @IsString()
  paymentStatus?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  amount?: number;

  @IsOptional()
  @IsString()
  recordId?: string;

  @IsOptional()
  @IsString()
  paidAt?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => SyncSubmissionPayloadDto)
  submission?: SyncSubmissionPayload;
}

export class PushSyncPayloadDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncItemDto)
  @IsOptional()
  houses?: SyncItem[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncItemDto)
  @IsOptional()
  pickups?: SyncItem[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncItemDto)
  @IsOptional()
  payments?: SyncItem[];
}
