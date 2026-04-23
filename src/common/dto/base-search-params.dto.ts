import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class BaseSearchParamsDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Numero de pagina a consultar.',
    default: 1,
  })
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? 1 : Number(value)))
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({
    example: 10,
    description: 'Cantidad maxima de registros por pagina.',
    default: 10,
  })
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? 10 : Number(value)))
  @IsInt()
  @Min(1)
  limit = 10;

  @ApiPropertyOptional({
    enum: ['ASC', 'DESC'],
    example: 'ASC',
    default: 'ASC',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? 'ASC' : String(value).toUpperCase(),
  )
  @IsIn(['ASC', 'DESC'])
  order: 'ASC' | 'DESC' = 'ASC';

  @ApiPropertyOptional({
    example: true,
    description: 'Si es false, la respuesta vuelve como lista simple sin meta.',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) {
      return true;
    }
    if (typeof value === 'boolean') {
      return value;
    }
    return String(value).toLowerCase() === 'true';
  })
  @IsBoolean()
  pagination = true;
}
