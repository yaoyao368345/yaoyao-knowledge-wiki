import test, { describe } from "node:test"
import assert from "node:assert"
import { processGoogleFonts } from "./theme"

describe("processGoogleFonts", () => {
  test("rewrites unicode-range .woff2 slice URLs preserving inner slice numbers", async () => {
    const stylesheet = `/* [4] */
@font-face {
  font-family: 'Noto Sans SC';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(https://fonts.gstatic.com/s/notosanssc/v37/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.4.woff2) format('woff2');
  unicode-range: U+20-7E;
}
/* [5] */
@font-face {
  font-family: 'Noto Sans SC';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(https://fonts.gstatic.com/s/notosanssc/v37/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.5.woff2) format('woff2');
  unicode-range: U+4E00-4E50;
}`

    const { processedStylesheet, fontFiles } =
      await processGoogleFonts(stylesheet)

    assert.strictEqual(
      processedStylesheet,
      `/* [4] */
@font-face {
  font-family: 'Noto Sans SC';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(./static/fonts/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.4.woff2) format('woff2');
  unicode-range: U+20-7E;
}
/* [5] */
@font-face {
  font-family: 'Noto Sans SC';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(./static/fonts/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.5.woff2) format('woff2');
  unicode-range: U+4E00-4E50;
}`,
    )

    assert.deepStrictEqual(fontFiles, [
      {
        url: "https://fonts.gstatic.com/s/notosanssc/v37/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.4.woff2",
        filename:
          "k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.4",
        extension: "woff2",
      },
      {
        url: "https://fonts.gstatic.com/s/notosanssc/v37/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.5.woff2",
        filename:
          "k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.5",
        extension: "woff2",
      },
    ])
  })

  test("extracts kit hash for subset URLs", async () => {
    const stylesheet = `@font-face {
  font-family: 'Schibsted Grotesk';
  src: url(https://fonts.gstatic.com/l/font?kit=Jqz55SSPQuCQF3t8uOwiUL-taUTtap9Gm-paoA.woff2) format('woff2');
}
@font-face {
  font-family: 'Schibsted Grotesk';
  font-weight: 700;
  src: url(https://fonts.gstatic.com/l/font?kit=abc123XYZ&skey=deadbeef&v=v1) format('truetype');
}`

    const { processedStylesheet, fontFiles } =
      await processGoogleFonts(stylesheet)

    assert.strictEqual(
      processedStylesheet,
      `@font-face {
  font-family: 'Schibsted Grotesk';
  src: url(./static/fonts/Jqz55SSPQuCQF3t8uOwiUL-taUTtap9Gm-paoA.woff2) format('woff2');
}
@font-face {
  font-family: 'Schibsted Grotesk';
  font-weight: 700;
  src: url(./static/fonts/abc123XYZ.ttf) format('truetype');
}`,
    )

    assert.deepStrictEqual(fontFiles, [
      {
        url: "https://fonts.gstatic.com/l/font?kit=Jqz55SSPQuCQF3t8uOwiUL-taUTtap9Gm-paoA.woff2",
        filename: "Jqz55SSPQuCQF3t8uOwiUL-taUTtap9Gm-paoA",
        extension: "woff2",
      },
      {
        url: "https://fonts.gstatic.com/l/font?kit=abc123XYZ&skey=deadbeef&v=v1",
        filename: "abc123XYZ",
        extension: "ttf",
      },
    ])
  })

  test("deduplicates repeated font URLs while preserving first-seen order", async () => {
    const urlA = "https://fonts.gstatic.com/s/inter/v18/fontA.woff2"
    const urlB = "https://fonts.gstatic.com/s/inter/v18/fontB.woff2"
    const urlC = "https://fonts.gstatic.com/s/inter/v18/fontC.woff"

    const stylesheet = `@font-face {
  font-weight: 400;
  src: url(${urlA}) format('woff2');
}
@font-face {
  font-weight: 500;
  src: url(${urlB}) format('woff2');
}
@font-face {
  font-weight: 600;
  src: url(${urlA}) format('woff2');
}
@font-face {
  font-weight: 700;
  src: url(${urlC}) format('woff');
}
@font-face {
  font-weight: 800;
  src: url(${urlB}) format('woff2');
}`

    const { processedStylesheet, fontFiles } =
      await processGoogleFonts(stylesheet)

    assert.strictEqual(
      processedStylesheet,
      `@font-face {
  font-weight: 400;
  src: url(./static/fonts/fontA.woff2) format('woff2');
}
@font-face {
  font-weight: 500;
  src: url(./static/fonts/fontB.woff2) format('woff2');
}
@font-face {
  font-weight: 600;
  src: url(./static/fonts/fontA.woff2) format('woff2');
}
@font-face {
  font-weight: 700;
  src: url(./static/fonts/fontC.woff) format('woff');
}
@font-face {
  font-weight: 800;
  src: url(./static/fonts/fontB.woff2) format('woff2');
}`,
    )

    assert.deepStrictEqual(fontFiles, [
      { url: urlA, filename: "fontA", extension: "woff2" },
      { url: urlB, filename: "fontB", extension: "woff2" },
      { url: urlC, filename: "fontC", extension: "woff" },
    ])
  })

  test("preserves exact whitespace between url(...) and format(...)", async () => {
    const stylesheet = `@font-face {
  src: url(https://fonts.gstatic.com/s/test/v1/nospace.woff2)format('woff2');
}
@font-face {
  src: url(https://fonts.gstatic.com/s/test/v1/multispace.woff2)   format('woff2');
}
@font-face {
  src: url(https://fonts.gstatic.com/s/test/v1/newline.otf)\n\tformat('OpenType');
}`

    const { processedStylesheet, fontFiles } =
      await processGoogleFonts(stylesheet)

    assert.strictEqual(
      processedStylesheet,
      `@font-face {
  src: url(./static/fonts/nospace.woff2)format('woff2');
}
@font-face {
  src: url(./static/fonts/multispace.woff2)   format('woff2');
}
@font-face {
  src: url(./static/fonts/newline.otf)\n\tformat('OpenType');
}`,
    )

    assert.deepStrictEqual(
      fontFiles.map((f) => ({ filename: f.filename, extension: f.extension })),
      [
        { filename: "nospace", extension: "woff2" },
        { filename: "multispace", extension: "woff2" },
        { filename: "newline", extension: "otf" },
      ],
    )
  })

  test("leaves non-matching CSS text untouched", async () => {
    const stylesheet = `/* comment mentioning https://fonts.gstatic.com/s/other/v1/ignored.woff2 */
body {
  background: url(https://example.com/bg.png);
}
@font-face {
  src: url(https://example.com/custom.woff2) format('woff2');
}`

    const { processedStylesheet, fontFiles } =
      await processGoogleFonts(stylesheet)

    assert.strictEqual(processedStylesheet, stylesheet)
    assert.deepStrictEqual(fontFiles, [])
  })
})
