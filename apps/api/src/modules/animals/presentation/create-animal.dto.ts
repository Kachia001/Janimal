import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger'
import { PageQuery } from '../../../common/pagination'
import { Transform } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  MaxLength,
  IsIn,
  IsInt,
  IsString,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator'
import type { AnimalInput } from '../domain/animal.repository'

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
const OptionalField = () => ValidateIf((_, value) => value !== undefined)

export class CreateAnimalDto implements AnimalInput {
  @ApiPropertyOptional({ type: [String] })
  @OptionalField()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(650000, { each: true })
  photos?: string[]

  @ApiProperty({ example: '보리', maxLength: 80 })
  @Trim()
  @IsString()
  @Length(1, 80)
  name!: string

  @ApiProperty({ example: '개', maxLength: 50 })
  @Trim()
  @IsString()
  @Length(1, 50)
  species!: string

  @ApiPropertyOptional({ example: '믹스', maxLength: 80 })
  @ValidateIf((_, value) => value != null)
  @Trim()
  @IsString()
  @Length(1, 80)
  breed?: string | null

  @ApiPropertyOptional({ enum: ['MALE', 'FEMALE', 'UNKNOWN'], default: 'UNKNOWN' })
  @OptionalField()
  @IsIn(['MALE', 'FEMALE', 'UNKNOWN'])
  sex?: AnimalInput['sex']

  @ApiPropertyOptional({ type: Number, minimum: 0, maximum: 1200 })
  @ValidateIf((_, value) => value != null)
  @Transform(({ value }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(0)
  @Max(1200)
  ageMonths?: number | null

  @ApiPropertyOptional({ maxLength: 2000 })
  @ValidateIf((_, value) => value != null)
  @Trim()
  @IsString()
  @Length(1, 2000)
  description?: string | null
}

export class UpdateAnimalDto extends PartialType(CreateAnimalDto, { skipNullProperties: false }) {}

export class AnimalQuery extends PageQuery {
  @ApiPropertyOptional()
  @OptionalField()
  @Trim()
  @IsString()
  @Length(1, 80)
  q?: string

  @ApiPropertyOptional()
  @OptionalField()
  @Trim()
  @IsString()
  @Length(1, 50)
  species?: string

  @ApiPropertyOptional({ enum: ['MALE', 'FEMALE', 'UNKNOWN'] })
  @OptionalField()
  @IsIn(['MALE', 'FEMALE', 'UNKNOWN'])
  sex?: AnimalInput['sex']

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @OptionalField()
  @IsIn(['true', 'false'])
  available?: 'true' | 'false'
}
