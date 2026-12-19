import {
  EnvironmentInjector,
  createEnvironmentInjector,
  runInInjectionContext,
} from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { mediaQuery } from "./media-query";

describe("mediaQuery", () => {
  let list: EventTarget & { matches: boolean };
  let injector: EnvironmentInjector;

  beforeEach(() => {
    list = Object.assign(new EventTarget(), { matches: false });
    spyOn(window, "matchMedia").and.returnValue(
      list as unknown as MediaQueryList,
    );
    injector = createEnvironmentInjector(
      [],
      TestBed.inject(EnvironmentInjector),
    );
  });

  const change = (matches: boolean) => {
    list.matches = matches;
    list.dispatchEvent(new Event("change"));
  };

  it("starts with the current state and follows changes", () => {
    const wide = runInInjectionContext(injector, () => mediaQuery("(x)"));
    expect(wide()).toBeFalse();

    change(true);
    expect(wide()).toBeTrue();
  });

  it("stops listening once its owner is destroyed", () => {
    const wide = runInInjectionContext(injector, () => mediaQuery("(x)"));
    injector.destroy();

    change(true);
    expect(wide()).toBeFalse();
  });
});
