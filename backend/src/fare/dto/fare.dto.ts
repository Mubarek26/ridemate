import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class SetFareDto {
  @IsInt()
  @Min(1)
  @Max(500000)
  @Type(() => Number)
  finalFareEtb!: number;
}
