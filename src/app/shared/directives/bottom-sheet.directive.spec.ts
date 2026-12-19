import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { BottomSheetDirective } from "./bottom-sheet.directive";
import { FULL_TOP } from "./bottom-sheet-physics";

@Component({
  standalone: true,
  imports: [BottomSheetDirective],
  // Like the trip page: something placed before the sheet reads its height.
  template: `
    <div style="position: relative; height: 800px; width: 400px; overflow: hidden">
      <output>{{ sheet.coveredHeight() }}</output>
      <div
        #sheet="bottomSheet"
        [appBottomSheet]="enabled"
        style="position: absolute; left: 0; right: 0; display: flex; flex-direction: column">
        <button type="button" data-sheet-handle (click)="sheet.toggle()">handle</button>
        <div data-sheet-scroll style="flex: 1; min-height: 0; overflow-y: auto">
          <button type="button" class="row" (click)="rowClicks = rowClicks + 1">row</button>
          <div style="height: 2000px"></div>
        </div>
      </div>
    </div>
  `,
})
class HostComponent {
  enabled = true;
  rowClicks = 0;
}

describe("BottomSheetDirective", () => {
  let fixture: ComponentFixture<HostComponent>;
  let element: HTMLElement;

  const query = (selector: string) =>
    element.querySelector<HTMLElement>(selector)!;
  const sheet = () => query("[data-sheet-scroll]").parentElement!;
  const covered = () => query("output").textContent;
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

  let reducedMotion: boolean;

  beforeEach(async () => {
    // No animation, so that a test can look at the result right away.
    reducedMotion = true;
    const real = window.matchMedia.bind(window);
    spyOn(window, "matchMedia").and.callFake((q: string) =>
      q.includes("reduced-motion")
        ? ({
            get matches() {
              return reducedMotion;
            },
          } as MediaQueryList)
        : real(q),
    );
    fixture = TestBed.createComponent(HostComponent);
    element = fixture.nativeElement;
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const pointer = (type: string, target: HTMLElement, y: number) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: "touch",
        clientX: 100,
        clientY: y,
        button: 0,
        bubbles: true,
        cancelable: true,
      }),
    );

  const drag = async (target: HTMLElement, from: number, to: number) => {
    // Synthetic pointers cannot be captured for real.
    spyOn(sheet(), "setPointerCapture");
    pointer("pointerdown", target, from);
    for (let i = 1; i <= 5; i++) {
      pointer("pointermove", target, from + ((to - from) * i) / 5);
    }
    await wait(100); // hold still, so that only the position counts
    pointer("pointerup", target, to);
    fixture.detectChanges();
  };

  it("rests half open and tells the page how much it covers", () => {
    expect(sheet().offsetTop).toBe(360);
    expect(covered()).toBe("440");
  });

  it("has no transform at rest, which would trap dialogs opened inside it", async () => {
    await drag(query(".row"), 450, 150);
    expect(sheet().style.transform).toBe("");
  });

  it("opens fully when the list is dragged up", async () => {
    await drag(query(".row"), 450, 150);

    expect(sheet().offsetTop).toBe(FULL_TOP);
    expect(covered()).toBe(String(800 - FULL_TOP));
  });

  it("leaves a fully open list to scroll by itself", async () => {
    query("[data-sheet-handle]").click();
    expect(sheet().offsetTop).toBe(FULL_TOP);
    query("[data-sheet-scroll]").scrollTop = 200;

    await drag(query(".row"), 300, 600);

    expect(sheet().offsetTop).toBe(FULL_TOP);
  });

  it("does not press what was under the finger after a drag, but does after a tap", async () => {
    const row = query(".row");
    const click = () =>
      row.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

    await drag(row, 450, 150);
    click();
    expect(fixture.componentInstance.rowClicks).toBe(0);

    pointer("pointerdown", row, 300);
    pointer("pointerup", row, 300);
    click();
    expect(fixture.componentInstance.rowClicks).toBe(1);
  });

  it("moves gradually, and can turn around halfway", async () => {
    reducedMotion = false;
    const top = () =>
      sheet().getBoundingClientRect().top -
      sheet().parentElement!.getBoundingClientRect().top;

    query("[data-sheet-handle]").click();
    fixture.detectChanges();
    await wait(80);
    const halfway = top();
    expect(halfway).toBeLessThan(360);
    expect(halfway).toBeGreaterThan(FULL_TOP);

    query("[data-sheet-handle]").click();
    fixture.detectChanges();
    expect(Math.abs(top() - halfway)).toBeLessThan(60);

    await wait(900);
    expect(top()).toBe(360);
    expect(sheet().style.transform).toBe("");
  });

  it("hands the element back to the stylesheet when disabled", async () => {
    fixture.componentInstance.enabled = false;
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(sheet().style.top).toBe("");
    expect(covered()).toBe("0");
  });
});
