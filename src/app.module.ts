import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from './accounts/accounts.module';
import { AuthModule } from './auth/auth.module';
import { BudgetTemplatesModule } from './budget-templates/budget-templates.module';
import { CategoriesModule } from './categories/categories.module';
import { databaseEntities } from './database/entities';
import { LoansModule } from './loans/loans.module';
import { MonthlyBudgetsModule } from './monthly-budgets/monthly-budgets.module';
import { MonthlyPeriodsModule } from './monthly-periods/monthly-periods.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SavingsGoalsModule } from './savings-goals/savings-goals.module';
import { TransactionsModule } from './transactions/transactions.module';
import { TransfersModule } from './transfers/transfers.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: '.env.local',
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const host = configService.getOrThrow<string>('DB_HOST');
        const port = Number(configService.getOrThrow<string>('DB_PORT'));
        const username = configService.getOrThrow<string>('DB_USER');
        const password = configService.getOrThrow<string>('DB_PASSWORD');
        const database = configService.getOrThrow<string>('DB_NAME');

        return {
          type: 'postgres' as const,
          host,
          port,
          username,
          password,
          database,
          synchronize: false,
          entities: databaseEntities,
        };
      },
    }),
    AuthModule,
    UsersModule,
    AccountsModule,
    CategoriesModule,
    TransactionsModule,
    TransfersModule,
    LoansModule,
    MonthlyPeriodsModule,
    MonthlyBudgetsModule,
    SavingsGoalsModule,
    BudgetTemplatesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
