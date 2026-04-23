import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return project health info', () => {
      expect(appController.getHealth()).toEqual({
        name: 'personal-finance-backend-v2',
        status: 'ok',
        message: 'NestJS base aligned with Spring Boot schema',
      });
    });
  });
});
