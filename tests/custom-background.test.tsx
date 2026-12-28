import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeBackground } from "@/components/ThemeBackground";
import { ThemeSelector } from "@/components/ThemeSelector";
import {
  MAX_BACKGROUND_BYTES,
  computeTargetDimensions,
  validateBackgroundFile,
  type StoredCustomBackground,
} from "@/lib/custom-background";
import { ThemeProvider } from "@/lib/theme";

const storageState = vi.hoisted(() => ({
  stored: null as StoredCustomBackground | null,
  saveError: null as Error | null,
  prepareError: null as Error | null,
  nextUrlId: 0,
}));

vi.mock("@/lib/custom-background", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/custom-background")>();
  return {
    ...actual,
    prepareCustomBackground: vi.fn(async (file: File) => {
      actual.validateBackgroundFile(file);
      if (storageState.prepareError) throw storageState.prepareError;
      return {
        blob: file,
        previewUrl: `blob:preview-${++storageState.nextUrlId}`,
        name: file.name,
        width: 1280,
        height: 720,
      };
    }),
    loadCustomBackground: vi.fn(async () => storageState.stored),
    saveCustomBackground: vi.fn(async (record: StoredCustomBackground) => {
      if (storageState.saveError) throw storageState.saveError;
      storageState.stored = record;
    }),
    deleteCustomBackground: vi.fn(async () => {
      storageState.stored = null;
    }),
  };
});

function renderAppearance() {
  return render(
    <ThemeProvider>
      <ThemeBackground />
      <ThemeSelector />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-artwork");
  storageState.stored = null;
  storageState.saveError = null;
  storageState.prepareError = null;
  storageState.nextUrlId = 0;

  let created = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:saved-${++created}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("custom-background validation and resizing helpers", () => {
  it("validates supported static image types and max file size", () => {
    expect(() => validateBackgroundFile(new File([], "empty.png", { type: "image/png" }))).toThrow(
      /empty/i,
    );
    expect(() =>
      validateBackgroundFile(new File(["gif"], "anim.gif", { type: "image/gif" })),
    ).toThrow(/Unsupported file format/);
    expect(() =>
      validateBackgroundFile(new File(["svg"], "vec.svg", { type: "image/svg+xml" })),
    ).toThrow(/Unsupported file format/);

    const oversized = new File([new Uint8Array(MAX_BACKGROUND_BYTES + 1)], "huge.jpg", {
      type: "image/jpeg",
    });
    expect(() => validateBackgroundFile(oversized)).toThrow(/too large/i);

    expect(() =>
      validateBackgroundFile(new File(["ok"], "wall.webp", { type: "image/webp" })),
    ).not.toThrow();
  });

  it("resizes large images proportionally while keeping smaller ones unchanged", () => {
    expect(computeTargetDimensions(1280, 720)).toEqual({ width: 1280, height: 720 });
    expect(computeTargetDimensions(3840, 2160)).toEqual({ width: 1920, height: 1080 });
    expect(computeTargetDimensions(2160, 3840)).toEqual({ width: 1080, height: 1920 });
  });
});

describe("Custom background in Theme Library", () => {
  it("shows validation errors without replacing the current background", async () => {
    storageState.stored = {
      blob: new File(["existing"], "existing.png", { type: "image/png" }),
      name: "existing.png",
      width: 800,
      height: 600,
      updatedAt: 1,
    };
    renderAppearance();

    await waitFor(() =>
      expect(document.documentElement.getAttribute("data-theme-artwork")).toBe("true"),
    );

    fireEvent.click(screen.getByRole("button", { name: "Open theme library" }));
    expect(screen.getByText("Stays on this device.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Replace" }));
    const input = screen.getByLabelText("Choose custom background image") as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(["bad"], "bad.gif", { type: "image/gif" })] },
    });

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Unsupported file format"),
    );
    expect(document.querySelector('img[src="blob:saved-1"]')).toBeTruthy();
  });

  it("previews before applying, persists across reload, toggles artwork, and removes cleanly", async () => {
    const view = renderAppearance();
    fireEvent.click(screen.getByRole("button", { name: "Open theme library" }));

    const input = screen.getByLabelText("Choose custom background image") as HTMLInputElement;
    const validFile = new File(["png-bytes"], "desk.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [validFile] } });

    const preview = (await screen.findByAltText("Custom background preview")) as HTMLImageElement;
    expect(preview.getAttribute("src")).toBe("blob:preview-1");
    expect(document.documentElement.getAttribute("data-theme-artwork")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByAltText("Custom background preview")).toBeNull();

    fireEvent.change(input, { target: { files: [validFile] } });
    await screen.findByAltText("Custom background preview");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Replace" })).toBeTruthy());
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
    expect(document.documentElement.getAttribute("data-theme-artwork")).toBe("true");
    expect(document.querySelector('img[src="blob:saved-1"]')).toBeTruthy();

    const toggle = screen.getByRole("switch", { name: /Background Artwork/i });
    fireEvent.click(toggle);
    expect(document.documentElement.getAttribute("data-theme-artwork")).toBe("false");
    expect(document.querySelector('[aria-hidden="true"] img[src="blob:saved-1"]')).toBeNull();
    expect(screen.getByAltText("Current custom background")).toBeTruthy();

    fireEvent.click(toggle);
    expect(document.documentElement.getAttribute("data-theme-artwork")).toBe("true");
    expect(document.querySelector('[aria-hidden="true"] img[src="blob:saved-1"]')).toBeTruthy();

    // Simulate reload by unmounting and remounting ThemeProvider.
    view.unmount();
    renderAppearance();
    await waitFor(() =>
      expect(document.documentElement.getAttribute("data-theme-artwork")).toBe("true"),
    );
    expect(document.querySelector('img[src="blob:saved-2"]')).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Open theme library" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(document.documentElement.getAttribute("data-theme-artwork")).toBe("false"),
    );
    expect(screen.getByRole("button", { name: "Choose image" })).toBeTruthy();
  });

  it("keeps the current background available if saving to device storage fails", async () => {
    storageState.stored = {
      blob: new File(["existing"], "existing.png", { type: "image/png" }),
      name: "existing.png",
      width: 800,
      height: 600,
      updatedAt: 1,
    };
    renderAppearance();

    await waitFor(() => expect(document.querySelector('img[src="blob:saved-1"]')).toBeTruthy());

    storageState.saveError = new Error(
      "Could not save this image on this device. Free up browser storage and try again.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Open theme library" }));
    const input = screen.getByLabelText("Choose custom background image") as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(["new"], "new.webp", { type: "image/webp" })] },
    });

    await screen.findByAltText("Custom background preview");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Could not save this image"),
    );
    expect(document.querySelector('img[src="blob:saved-1"]')).toBeTruthy();
  });
});
