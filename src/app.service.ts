import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return {
      name: 'personal-finance-backend-v2',
      status: 'ok',
      message: 'NestJS base aligned with Spring Boot schema',
    };
  }
}
