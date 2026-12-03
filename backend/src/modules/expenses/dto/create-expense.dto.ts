import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ExpenseItemDto {
  @IsString()
  @Length(1, 120)
  itemName: string;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity: number;

  @IsString()
  @Length(1, 40)
  unit: string;

  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  unitPrice: number;
}

export class CreateExpenseDto {
  @IsString()
  categoryId: string;

  @IsString()
  @Length(10, 10)
  expenseDate: string;

  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  amount: number;

  @IsString()
  @Length(1, 500)
  description: string;

  @IsOptional()
  @IsString()
  @Length(1, 160)
  vendorName?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ExpenseItemDto)
  items?: ExpenseItemDto[];
}
