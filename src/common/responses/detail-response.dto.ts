import { ApiProperty } from '@nestjs/swagger';

export class DetailResponseDto<T> {
  @ApiProperty({
    description: 'Objeto de respuesta del endpoint.',
  })
  data: T;

  constructor(data: T) {
    this.data = data;
  }
}
