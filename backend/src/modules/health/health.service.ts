import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  check(): { status: 'ok'; service: string } {
    // This checks API liveness only. Database readiness comes with the database module.
    return { status: 'ok', service: 'g-rides-api' };
  }
}
