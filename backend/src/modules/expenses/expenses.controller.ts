import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto';
import { UpdateExpenseCategoryDto } from './dto/update-expense-category.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ListExpensesDto } from './dto/list-expenses.dto';
import { VoidExpenseDto } from './dto/void-expense.dto';
import { ExpensesService } from './expenses.service';

@Roles('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get('categories')
  listCategories() {
    return this.expensesService.listCategories();
  }

  @Post('categories')
  createCategory(@Body() dto: CreateExpenseCategoryDto) {
    return this.expensesService.createCategory(dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id') id: string,
    @Body() dto: UpdateExpenseCategoryDto,
  ) {
    return this.expensesService.updateCategory(id, dto);
  }

  @Get()
  listExpenses(@Query() query: ListExpensesDto) {
    return this.expensesService.listExpenses(query);
  }

  @Get('suggestions')
  itemSuggestions() {
    return this.expensesService.itemSuggestions();
  }

  @Post()
  createExpense(
    @Body() dto: CreateExpenseDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.expensesService.createExpense(dto, adminId);
  }

  @Patch(':id')
  updateExpense(
    @Param('id') id: string,
    @Body() dto: CreateExpenseDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.expensesService.updateExpense(id, dto, adminId);
  }

  @Delete(':id')
  deleteExpense(
    @Param('id') id: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.expensesService.deleteExpense(id, adminId);
  }

  @Patch(':id/void')
  voidExpense(
    @Param('id') id: string,
    @Body() dto: VoidExpenseDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.expensesService.voidExpense(id, dto.reason, adminId);
  }
}
