import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import {
  IsISO8601,
  MaxLength,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ValidateIf,
} from 'class-validator'
import { PageQuery } from '../../../common/pagination'
import {
  decisions,
  requestTypes,
  statuses,
  type Decision,
  type RequestFilter,
  type Submission,
} from '../domain/request.repository'

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))

export class SubmitRequestDto implements Submission {
  @ApiProperty({ enum: requestTypes })
  @IsIn(requestTypes)
  type!: Submission['type']

  @ApiProperty({ minLength: 1, maxLength: 2000, example: '다른 강아지들과도 잘 지내나요?' })
  @Trim()
  @IsString()
  @Length(1, 2000)
  message!: string
}

export class ReviewRequestDto implements Decision {
  @ApiProperty({ enum: [...decisions, 'CANCELLED'] })
  @IsIn([...decisions, 'CANCELLED'])
  status!: Decision['status']

  @ApiPropertyOptional({
    minLength: 1,
    maxLength: 2000,
    description: '문의 답변과 승인 취소에는 필수입니다.',
  })
  @ValidateIf(
    (dto: ReviewRequestDto, value) =>
      ['ANSWERED', 'CANCELLED'].includes(dto.status) || value !== undefined,
  )
  @Trim()
  @IsString()
  @Length(1, 2000)
  reply?: string
}

export class CancelDto {
  @ValidateIf((_, v) => v !== undefined) @Trim() @IsString() @Length(1, 2000) reply?: string
}
export class ScheduleDto extends CancelDto {
  @IsIn(['REVIEW', 'VISIT']) stage!: 'REVIEW' | 'VISIT'
  @ValidateIf((dto: ScheduleDto, v) => dto.stage === 'VISIT' || v !== undefined)
  @IsISO8601({ strict: true })
  visitAt?: string
}
export class MemoDto {
  @Trim() @IsString() @MaxLength(2000) memo!: string
}

export class RequestQuery extends PageQuery implements RequestFilter {
  @IsOptional() @Trim() @IsString() @Length(1, 254) q?: string
  @ApiPropertyOptional({ enum: requestTypes })
  @IsOptional()
  @IsIn(requestTypes)
  type?: Submission['type']

  @ApiPropertyOptional({ enum: statuses })
  @IsOptional()
  @IsIn(statuses)
  status?: RequestFilter['status']

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  animalId?: string
}
