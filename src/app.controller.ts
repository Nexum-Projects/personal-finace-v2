import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';

@Controller()
@ApiTags('Health')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Health check del servicio' })
  @ApiOkResponse({
    description: 'Estado general del backend.',
  })
  getHealth() {
    return this.appService.getHealth();
  }
}
