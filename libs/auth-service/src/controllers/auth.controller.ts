import { CommandBus } from '@nestjs/cqrs';
import { Controller } from '@nestjs/common';
import { AuthService } from '../services/auth.service';

@Controller({ path: '' })
export class AuthController {
  constructor(
    public command: CommandBus,
    public readonly authService: AuthService,
  ) {}
}
