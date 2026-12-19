import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { TranslateModule } from "@ngx-translate/core";
import { TripInviteResponse } from "../../../core/models/invite.model";
import { TripMemberResponse } from "../../../core/models/trip.model";
import { initialsOf } from "../../../shared/utils/initials";
import { PendingInvitesSectionComponent } from "./pending-invites-section.component";
import { TripMembersSectionComponent } from "./trip-members-section.component";

const MAX_AVATARS = 3;

/** Button over the map that opens a window with the trip's members and invites. */
@Component({
  selector: "app-trip-people",
  standalone: true,
  imports: [
    TranslateModule,
    PendingInvitesSectionComponent,
    TripMembersSectionComponent,
  ],
  templateUrl: "./trip-people.component.html",
})
export class TripPeopleComponent {
  readonly tripId = input.required<number>();
  readonly members = input.required<TripMemberResponse[]>();
  readonly isOwner = input(false);
  readonly currentUserId = input<number | null>(null);

  readonly invite = output<void>();
  readonly opened = output<void>();

  readonly open = signal(false);

  readonly visibleMembers = computed(() =>
    this.members().slice(0, MAX_AVATARS),
  );
  readonly overflowCount = computed(() =>
    Math.max(0, this.members().length - MAX_AVATARS),
  );

  private readonly pendingInvites = viewChild(PendingInvitesSectionComponent);
  private readonly window = viewChild<ElementRef<HTMLElement>>("window");
  private readonly trigger =
    viewChild.required<ElementRef<HTMLElement>>("trigger");
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  initialsOf = initialsOf;

  constructor() {
    // When the window appears, the keyboard and screen readers continue inside it.
    effect(() => this.window()?.nativeElement.focus());
  }

  toggle(): void {
    if (this.open()) {
      this.close();
      return;
    }
    this.open.set(true);
    this.opened.emit();
  }

  close(): void {
    if (!this.open()) return;
    const hadFocus = this.host.contains(document.activeElement);
    this.open.set(false);
    if (hadFocus) this.trigger().nativeElement.focus();
  }

  onEscape(): void {
    // Escape belongs to a dialog opened from here (remove member, cancel invite).
    if (!document.querySelector("[aria-modal=true]")) this.close();
  }

  /** Shows a new invite at once. A closed window loads the list when it opens. */
  addInvite(invite: TripInviteResponse): void {
    this.pendingInvites()?.addInvite(invite);
  }
}
