import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { AdminRole, ReportStatus, TripStatus } from '@prisma/client';

export class AdminLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

export class CreateStaffDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  fullName!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password!: string;

  @IsEnum(AdminRole)
  role!: AdminRole;
}

export class UpdateStaffDto {
  @IsOptional()
  @IsEnum(AdminRole)
  role?: AdminRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password?: string;
}

export class AdminUsersQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @IsOptional()
  @IsIn(['all', 'flagged', 'banned', 'active'])
  filter?: 'all' | 'flagged' | 'banned' | 'active';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number;
}

export class SetBanDto {
  @IsBoolean()
  isBanned!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  reason?: string;
}

export class AdjustNoShowsDto {
  @IsInt()
  @Min(0)
  @Max(100)
  @Type(() => Number)
  noShowCount!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason!: string;
}

export class AdminTripsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsEnum(TripStatus)
  status?: TripStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number;
}

export class AdminForceCancelDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  reason!: string;
}

export class AdminReportsQueryDto {
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number;
}

export class UpdateReportDto {
  @IsEnum(ReportStatus)
  status!: ReportStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  resolutionNote?: string;

  @IsOptional()
  @IsBoolean()
  banReportedUser?: boolean;
}

export class BroadcastNotificationDto {
  @IsIn(['all', 'active_7d', 'flagged'])
  segment!: 'all' | 'active_7d' | 'flagged';

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  body!: string;
}

export class UpdateBroadcastDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  body?: string;
}

export class UpdateSystemSettingsDto {
  @IsOptional()
  @IsInt()
  @Min(200)
  @Max(20000)
  @Type(() => Number)
  matchPickupRadiusM?: number;

  @IsOptional()
  @IsInt()
  @Min(200)
  @Max(30000)
  @Type(() => Number)
  matchDestRadiusM?: number;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(240)
  @Type(() => Number)
  matchTimeWindowMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(6)
  @Type(() => Number)
  maxSeatsPerTrip?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  @Type(() => Number)
  tripDailyCreateLimit?: number;

  @IsOptional()
  @IsBoolean()
  otpRequired?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  autoFlagMinAvg?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  @Type(() => Number)
  autoFlagMaxNoShows?: number;
}
