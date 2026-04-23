import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorDto } from '../common/dto/error.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { DetailResponseDto } from '../common/responses/detail-response.dto';
import {
  ApiDetailResponse,
  ApiListOrPageResponse,
  ApiNoContent,
} from '../common/swagger/api-response.decorators';
import { CategoriesService } from './categories.service';
import { CategoryResponseDto } from './dto/category-response.dto';
import { CategorySearchParamsDto } from './dto/category-search-params.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Controller('api/categories')
@UseGuards(JwtAuthGuard)
@ApiTags('Categories')
@ApiBearerAuth('bearerAuth')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  @ApiOperation({ summary: 'Crear categoria' })
  @ApiDetailResponse(CategoryResponseDto, 'Categoria creada correctamente.', 201)
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createCategory(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() createCategoryDto: CreateCategoryDto,
  ) {
    const category = await this.categoriesService.createCategory(
      requester,
      createCategoryDto,
    );
    return new DetailResponseDto(category);
  }

  @Get()
  @ApiOperation({ summary: 'Listar categorias' })
  @ApiListOrPageResponse(
    CategoryResponseDto,
    'Listado de categorias con o sin paginacion.',
  )
  @ApiUnauthorizedResponse({ description: 'JWT invalido o ausente.', type: ErrorDto })
  findManyCategories(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: CategorySearchParamsDto,
  ) {
    return this.categoriesService.findManyCategories(requester, searchParams);
  }

  @Get(':categoryId')
  @ApiOperation({ summary: 'Obtener categoria por ID' })
  @ApiDetailResponse(CategoryResponseDto, 'Categoria encontrada.')
  @ApiNotFoundResponse({ description: 'Categoria no encontrada.', type: ErrorDto })
  async getCategoryById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
  ) {
    const category = await this.categoriesService.findCategoryById(
      requester,
      categoryId,
    );
    return new DetailResponseDto(category);
  }

  @Put(':categoryId')
  @ApiOperation({ summary: 'Actualizar categoria' })
  @ApiDetailResponse(CategoryResponseDto, 'Categoria actualizada correctamente.')
  @ApiNotFoundResponse({ description: 'Categoria no encontrada.', type: ErrorDto })
  async updateCategory(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ) {
    const category = await this.categoriesService.updateCategory(
      requester,
      categoryId,
      updateCategoryDto,
    );
    return new DetailResponseDto(category);
  }

  @Delete(':categoryId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Desactivar categoria' })
  @ApiNoContent('Categoria desactivada correctamente.')
  async deactivateCategory(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
  ) {
    await this.categoriesService.deactivateCategory(requester, categoryId);
  }
}
