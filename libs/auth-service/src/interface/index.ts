import { ApiProperty } from '@nestjs/swagger';

export class AvailabilityCheckInfo {
  @ApiProperty({ type: Boolean, example: false })
  isAvailable: boolean;
}
