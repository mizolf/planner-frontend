import { Component, inject } from "@angular/core";
import { TranslateModule } from "@ngx-translate/core";

import { InviteService } from "../../core/services/invite.service";
import { MyInvitesComponent } from "./my-invites.component";

@Component({
  selector: "app-invites-page",
  standalone: true,
  imports: [TranslateModule, MyInvitesComponent],
  templateUrl: "./invites-page.component.html",
})
export class InvitesPageComponent {
  constructor() {
    inject(InviteService).loadMyInvites();
  }
}
