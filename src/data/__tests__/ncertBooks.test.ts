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

  it("Class 10 (X) ki books official PDF numbering par hain", () => {
    const sci10 = ncertChaptersFor(10, "Science");
    expect(sci10.length).toBe(13);
    expect(sci10[0].title).toBe("Chemical Reactions and Equations");
    expect(ncertPdf(sci10[0].bookId, sci10[0].fileNo)).toContain("jesc101.pdf");
    expect(ncertPdf(sci10[12].bookId, sci10[12].fileNo)).toContain("jesc113.pdf");
    // file numbering continuous honi chahiye, warna reader galat PDF kholta hai
    expect(sci10.map((c) => c.fileNo)).toEqual(
      Array.from({ length: 13 }, (_, i) => i + 1),
    );

    const mat10 = ncertChaptersFor(10, "Mathematics");
    expect(mat10.length).toBe(14);
    expect(mat10[9].title).toBe("Circles");
    expect(ncertPdf(mat10[9].bookId, mat10[9].fileNo)).toContain("jemh110.pdf");
    expect(mat10[13].title).toBe("Probability");
    expect(ncertPdf(mat10[13].bookId, mat10[13].fileNo)).toContain("jemh114.pdf");
    expect(mat10.map((c) => c.fileNo)).toEqual(
      Array.from({ length: 14 }, (_, i) => i + 1),
    );
  });

  it("jiska data nahi hai uske liye jhoothi list nahi banti", () => {
    expect(ncertChaptersFor(10, "Physics")).toEqual([]);
    expect(ncertChaptersFor(9, "Chemistry")).toEqual([]);
    // Class 6–9 ki nayi NCF books ke codes verify hone tak koi list nahi
    expect(ncertChaptersFor(9, "Science")).toEqual([]);
    expect(ncertChaptersFor(8, "Mathematics")).toEqual([]);
    expect(ncertPdf("jesc1", 14)).toBeNull();
  });
});
