import { ApiProperty } from '@nestjs/swagger';
import { DataResponse } from './data-response.interface';
import { PageMetaDto } from './page-meta.dto';

export class PageResponseDto<T> implements DataResponse<T> {
  @ApiProperty({
    type: 'array',
    description: 'Coleccion paginada de resultados.',
  })
  public data: T[];

  @ApiProperty({
    type: () => PageMetaDto,
  })
  public meta: PageMetaDto;

  constructor(
    data: T[],
    meta: PageMetaDto,
  ) {
    this.data = data;
    this.meta = meta;
  }
}
