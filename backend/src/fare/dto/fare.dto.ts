import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SetFareDto {
  @IsInt()
  @Min(1)
  @Max(500000)
  @Type(() => Number)
  finalFareEtb!: number;
}

export class BookRideDetailsDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  rideApp?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  carModel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  carColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  plateNumber?: string;
}

export class MarkPaidDto {
  @IsOptional()
  @IsIn(['cash', 'mobile_money'])
  paymentMethod?: 'cash' | 'mobile_money';
}
