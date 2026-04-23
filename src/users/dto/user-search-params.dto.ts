import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BaseSearchParamsDto } from '../../common/dto/base-search-params.dto';

export class UserSearchParamsDto extends BaseSearchParamsDto {
  @ApiPropertyOptional({
    example: 'daniel',
    description: 'Busca por username o email.',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    example: 'createdAt',
    description: 'Campo permitido para ordenar.',
  })
  @IsOptional()
  @IsString()
  orderBy?: string;
}
