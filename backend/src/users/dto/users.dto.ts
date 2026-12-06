import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  fullName?: string;

  @IsOptional()
  @IsIn(['male', 'female', 'other'])
  gender?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200000)
  avatarUrl?: string;

  @IsOptional()
  @IsIn(['en', 'am'])
  language?: string;
}

export class UpdatePushTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  pushToken!: string;
}
