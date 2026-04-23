import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { databaseEntities } from './src/database/entities';

config({ path: '.env.local' });

export const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT as string, 10),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  synchronize: false,
  entities: databaseEntities,
  migrations: ['src/migrations/*{.ts,.js}'],
});
