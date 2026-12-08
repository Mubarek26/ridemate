import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateSavedPlaceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(140)
  label!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @IsOptional()
  @IsIn(['home', 'work', 'school', 'pin'])
  icon?: 'home' | 'work' | 'school' | 'pin';
}

export class CreateCommuteAlertDto {
  @IsString()
  @MinLength(1)
  @MaxLength(140)
  pickupLabel!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  pickupLat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  pickupLng!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(140)
  destLabel!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  destLat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  destLng!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(200)
  @Max(10000)
  pickupRadiusM?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(200)
  @Max(10000)
  destRadiusM?: number;

  @IsOptional()
  @IsBoolean()
  womenOnly?: boolean;
}

export class UpdateCommuteAlertDto {
  @IsBoolean()
  isActive!: boolean;
}
