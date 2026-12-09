import type { Transport } from '../client/transport.js';

import { AccessTokenModule } from './access_token.js';
import { AccountModule } from './account.js';
import { AiModule } from './ai.js';
import { ApikeysModule } from './apikeys.js';
import { AuthModule } from './auth.js';
import { CodeModule } from './code.js';
import { ComplianceModule } from './compliance.js';
import { DatabaseModule } from './database.js';
import { DiagnosticsModule } from './diagnostics.js';
import { EchoModule } from './echo.js';
import { EmailModule } from './email.js';
import { EnvironmentsModule } from './environments.js';
import { FilesModule } from './files.js';
import { IntegrationsModule } from './integrations.js';
import { LogsModule } from './logs.js';
import { MembershipModule } from './membership.js';
import { NotificationsModule } from './notifications.js';
import { OauthModule } from './oauth.js';
import { PaymentsModule } from './payments.js';
import { ProjectsModule } from './projects.js';
import { PublicModule } from './public.js';
import { RegionsModule } from './regions.js';
import { ResourcesModule } from './resources.js';
import { SchedulerModule } from './scheduler.js';
import { SupportModule } from './support.js';
import { TriggersModule } from './triggers.js';
import { WebhooksModule } from './webhooks.js';
import { WellKnownModule } from './well_known.js';

// @hand-written:begin top
export { COLLECTION_EXPORT_SETTLED_STATUSES } from './database.js';
export type { ExportRecordsOptions, WaitForCollectionExportOptions } from './database.js';
export type {
  EmailCampaignSchedulerTaskInput,
  GetSchedulerTaskRunsInput,
  PushCampaignSchedulerTaskInput,
  SaveSchedulerTaskInput,
  SchedulerEmailCampaignInput,
  SchedulerPushCampaignInput,
  SchedulerSmsCampaignInput,
  SchedulerTaskInput,
  SchedulerTaskRun,
  SchedulerTaskRunOutcomeName,
  SchedulerTaskRunsResponse,
  SmsCampaignSchedulerTaskInput,
} from './scheduler.js';
// @hand-written:end

/**
 * Auto-generated namespace exposing every hub endpoint group.
 * Refreshed by `npm run generate-endpoints`.
 */
export class HubNamespace {
  public readonly accessToken: AccessTokenModule;
  public readonly account: AccountModule;
  public readonly ai: AiModule;
  public readonly apikeys: ApikeysModule;
  public readonly auth: AuthModule;
  public readonly code: CodeModule;
  public readonly compliance: ComplianceModule;
  public readonly database: DatabaseModule;
  public readonly diagnostics: DiagnosticsModule;
  public readonly echo: EchoModule;
  public readonly email: EmailModule;
  public readonly environments: EnvironmentsModule;
  public readonly files: FilesModule;
  public readonly integrations: IntegrationsModule;
  public readonly logs: LogsModule;
  public readonly membership: MembershipModule;
  public readonly notifications: NotificationsModule;
  public readonly oauth: OauthModule;
  public readonly payments: PaymentsModule;
  public readonly projects: ProjectsModule;
  public readonly public: PublicModule;
  public readonly regions: RegionsModule;
  public readonly resources: ResourcesModule;
  public readonly scheduler: SchedulerModule;
  public readonly support: SupportModule;
  public readonly triggers: TriggersModule;
  public readonly webhooks: WebhooksModule;
  public readonly wellKnown: WellKnownModule;

  constructor(transport: Transport) {
    this.accessToken = new AccessTokenModule(transport);
    this.account = new AccountModule(transport);
    this.ai = new AiModule(transport);
    this.apikeys = new ApikeysModule(transport);
    this.auth = new AuthModule(transport);
    this.code = new CodeModule(transport);
    this.compliance = new ComplianceModule(transport);
    this.database = new DatabaseModule(transport);
    this.diagnostics = new DiagnosticsModule(transport);
    this.echo = new EchoModule(transport);
    this.email = new EmailModule(transport);
    this.environments = new EnvironmentsModule(transport);
    this.files = new FilesModule(transport);
    this.integrations = new IntegrationsModule(transport);
    this.logs = new LogsModule(transport);
    this.membership = new MembershipModule(transport);
    this.notifications = new NotificationsModule(transport);
    this.oauth = new OauthModule(transport);
    this.payments = new PaymentsModule(transport);
    this.projects = new ProjectsModule(transport);
    this.public = new PublicModule(transport);
    this.regions = new RegionsModule(transport);
    this.resources = new ResourcesModule(transport);
    this.scheduler = new SchedulerModule(transport);
    this.support = new SupportModule(transport);
    this.triggers = new TriggersModule(transport);
    this.webhooks = new WebhooksModule(transport);
    this.wellKnown = new WellKnownModule(transport);
  }
}
