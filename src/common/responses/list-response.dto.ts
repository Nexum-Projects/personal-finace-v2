import { ApiProperty } from '@nestjs/swagger';
import { DataResponse } from './data-response.interface';

export class ListResponseDto<T> implements DataResponse<T> {
  @ApiProperty({
    type: 'array',
    description: 'Coleccion de resultados.',
  })
  data: T[];

  constructor(data: T[]) {
    this.data = data;
  }
}
