import { Component } from "@angular/core";
import { TranslateModule } from "@ngx-translate/core";

import { MyInvitesComponent } from "./my-invites.component";

@Component({
  selector: "app-invites-page",
  standalone: true,
  imports: [TranslateModule, MyInvitesComponent],
  templateUrl: "./invites-page.component.html",
})
export class InvitesPageComponent {}
