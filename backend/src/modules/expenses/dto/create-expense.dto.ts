import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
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
  quantity: number;

  @IsString()
  @Length(1, 40)
  unit: string;

  @IsInt()
  @Min(0)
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
  @ValidateNested({ each: true })
  @Type(() => ExpenseItemDto)
  items?: ExpenseItemDto[];
}
