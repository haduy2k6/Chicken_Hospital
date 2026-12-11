import { IsOptional, IsString, MaxLength } from 'class-validator';

export class DeleteCaseDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  confirmName?: string;
}
