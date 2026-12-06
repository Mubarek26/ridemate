import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class SingleRatingDto {
  @IsUUID()
  rateeId!: string;

  @IsInt()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  score!: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(8)
  tags?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(400)
  comment?: string;
}

export class SubmitTripRatingsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => SingleRatingDto)
  ratings!: SingleRatingDto[];
}
