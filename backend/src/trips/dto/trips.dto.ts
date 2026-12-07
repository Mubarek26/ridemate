import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateTripDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  pickupLabel!: string;

  @IsLatitude()
  @Type(() => Number)
  pickupLat!: number;

  @IsLongitude()
  @Type(() => Number)
  pickupLng!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  destLabel!: string;

  @IsLatitude()
  @Type(() => Number)
  destLat!: number;

  @IsLongitude()
  @Type(() => Number)
  destLng!: number;

  @IsDateString()
  departAt!: string;

  @IsInt()
  @Min(2)
  @Max(4)
  @Type(() => Number)
  seatsTotal!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  @Type(() => Number)
  estimatedFareEtb?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  womenOnly?: boolean;

  @IsOptional()
  @IsBoolean()
  canBook?: boolean;
}

export class UpdateTripDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  pickupLabel?: string;

  @IsOptional()
  @IsLatitude()
  @Type(() => Number)
  pickupLat?: number;

  @IsOptional()
  @IsLongitude()
  @Type(() => Number)
  pickupLng?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  destLabel?: string;

  @IsOptional()
  @IsLatitude()
  @Type(() => Number)
  destLat?: number;

  @IsOptional()
  @IsLongitude()
  @Type(() => Number)
  destLng?: number;

  @IsOptional()
  @IsDateString()
  departAt?: string;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(4)
  @Type(() => Number)
  seatsTotal?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  @Type(() => Number)
  estimatedFareEtb?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  womenOnly?: boolean;
}

export class SearchTripsQueryDto {
  @IsLatitude()
  @Type(() => Number)
  pickupLat!: number;

  @IsLongitude()
  @Type(() => Number)
  pickupLng!: number;

  @IsLatitude()
  @Type(() => Number)
  destLat!: number;

  @IsLongitude()
  @Type(() => Number)
  destLng!: number;

  @IsOptional()
  @IsDateString()
  departAt?: string;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(20000)
  @Type(() => Number)
  radius?: number;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(240)
  @Type(() => Number)
  timeWindowMinutes?: number;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  womenOnly?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  @Type(() => Number)
  seats?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  @Type(() => Number)
  limit?: number;
}

export class SuggestPlacesQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsLatitude()
  @Type(() => Number)
  lat?: number;

  @IsOptional()
  @IsLongitude()
  @Type(() => Number)
  lng?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  @Type(() => Number)
  limit?: number;
}

export class NearbyTripsQueryDto {
  @IsLatitude()
  @Type(() => Number)
  lat!: number;

  @IsLongitude()
  @Type(() => Number)
  lng!: number;

  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(100000)
  @Type(() => Number)
  radius?: number;
}
