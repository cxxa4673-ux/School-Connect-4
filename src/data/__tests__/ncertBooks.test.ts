import { describe, expect, it } from "vitest";
import { NCERT_BOOKS, ncertChaptersFor, ncertPdf } from "../ncertBooks";

/** Chapter titles NCERT ke official (rationalised) books ke file order me hain —
 * title[i] hamesha `${bookId}${i+1 padded}.pdf` se khulta hai. */
describe("NCERT book data", () => {
  it("har book ke chapterTitles uske chapter count ke barabar hain", () => {
    for (const b of NCERT_BOOKS) {
      expect(b.chapterTitles.length, `${b.id} titles`).toBe(b.chapters);
      for (const t of b.chapterTitles) {
        expect(t.trim().length, `${b.id}: "${t}"`).toBeGreaterThan(3);
      }
    }
  });

  it("class+subject ka poora syllabus order me milta hai (parts milke)", () => {
    const phy12 = ncertChaptersFor(12, "Physics");
    expect(phy12.length).toBe(14);
    expect(phy12[0].title).toBe("Electric Charges and Fields");
    // Part II global chapter 9 se continue hota hai, file numbering part ke andar
    expect(phy12[8].globalNo).toBe(9);
    expect(phy12[8].title).toBe("Ray Optics and Optical Instruments");
    expect(phy12[8].fileNo).toBe(1);
    expect(ncertPdf(phy12[8].bookId, phy12[8].fileNo)).toContain(
      "leph201.pdf",
    );
    expect(ncertChaptersFor(11, "Physics").length).toBe(14);
    expect(ncertChaptersFor(12, "Biology").length).toBe(13);
  });

  it("jiska data nahi hai uske liye jhoothi list nahi banti", () => {
    expect(ncertChaptersFor(10, "Physics")).toEqual([]);
    expect(ncertChaptersFor(9, "Chemistry")).toEqual([]);
  });
});
