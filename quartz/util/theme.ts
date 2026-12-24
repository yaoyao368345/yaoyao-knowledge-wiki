export interface ColorScheme {
  light: string
  lightgray: string
  gray: string
  darkgray: string
  dark: string
  secondary: string
  tertiary: string
  highlight: string
  textHighlight: string
}

interface Colors {
  lightMode: ColorScheme
  darkMode: ColorScheme
}

export type FontSpecification =
  | string
  | {
      name: string
      weights?: number[]
      includeItalic?: boolean
    }

export interface Theme {
  typography: {
    title?: FontSpecification
    header: FontSpecification
    body: FontSpecification
    code: FontSpecification
    // Fallback face appended after the Latin fonts, e.g. a CJK family,
    // so non-Latin text renders in a consistent typeface instead of the
    // browser's generic system fallback.
    cjk?: FontSpecification
  }
  cdnCaching: boolean
  colors: Colors
  fontOrigin: "googleFonts" | "local"
}

export type ThemeKey = keyof Colors

const DEFAULT_SANS_SERIF =
  'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"'
const DEFAULT_MONO = "ui-monospace, SFMono-Regular, SF Mono, Menlo, monospace"

export function getFontSpecificationName(spec: FontSpecification): string {
  if (typeof spec === "string") {
    return spec
  }

  return spec.name
}

function formatFontSpecification(
  type: "title" | "header" | "body" | "code",
  spec: FontSpecification,
) {
  if (typeof spec === "string") {
    spec = { name: spec }
  }

  const defaultIncludeWeights = type === "header" ? [400, 700] : [400, 600]
  const defaultIncludeItalic = type === "body"
  const weights = spec.weights ?? defaultIncludeWeights
  const italic = spec.includeItalic ?? defaultIncludeItalic

  const features: string[] = []
  if (italic) {
    features.push("ital")
  }

  if (weights.length > 1) {
    const weightSpec = italic
      ? weights
          .flatMap((w) => [`0,${w}`, `1,${w}`])
          .sort()
          .join(";")
      : weights.join(";")

    features.push(`wght@${weightSpec}`)
  }

  if (features.length > 0) {
    return `${spec.name}:${features.join(",")}`
  }

  return spec.name
}

export function googleFontHref(theme: Theme) {
  const { header, body, code, cjk } = theme.typography
  const families = [
    formatFontSpecification("header", header),
    formatFontSpecification("body", body),
    formatFontSpecification("code", code),
  ]
  if (cjk) {
    families.push(formatFontSpecification("body", cjk))
  }

  return `https://fonts.googleapis.com/css2?family=${families.join("&family=")}&display=swap`
}

export function googleFontSubsetHref(theme: Theme, text: string) {
  const title = theme.typography.title || theme.typography.header
  const titleFont = formatFontSpecification("title", title)

  return `https://fonts.googleapis.com/css2?family=${titleFont}&text=${encodeURIComponent(text)}&display=swap`
}

export interface GoogleFontFile {
  url: string
  filename: string
  extension: string
}

const fontMimeMap: Record<string, string> = {
  truetype: "ttf",
  woff: "woff",
  woff2: "woff2",
  opentype: "otf",
}

export async function processGoogleFonts(
  stylesheet: string,
): Promise<{
  processedStylesheet: string
  fontFiles: GoogleFontFile[]
}> {
  const fontSourceRegex =
    /url\((https:\/\/fonts.gstatic.com\/[^)]+?)\)\s*format\('(\w+?)'\);/g
  const fontFiles: GoogleFontFile[] = []
  const seenFilenames = new Set<string>()

  const processedStylesheet = stylesheet.replace(
    fontSourceRegex,
    (match, url: string, format: string) => {
      const extension = fontMimeMap[format.toLowerCase()]
      // keep the full basename (minus its final extension): unicode-range slice
      // URLs differ only in an inner ".N" part, e.g. k3kXo…VH8V.4.woff2 vs .5.woff2,
      // so stopping at the first "." would collapse every slice into one file.
      // subset requests return /l/font?kit=<hash>.<ext> instead — name those by
      // the kit hash, or every subset collapses to the same file
      const kitName = url.split("kit=")[1]?.split(/[.&]/)[0]
      const filename =
        kitName ??
        url
          .split("/")
          .pop()!
          .split("?")[0]
          .replace(/\.[^.]+$/, "")
      // index.css sits at the site root, so a relative URL works in dev and prod
      const staticUrl = `./static/fonts/${filename}.${extension}`

      if (!seenFilenames.has(filename)) {
        seenFilenames.add(filename)
        fontFiles.push({ url, filename, extension })
      }

      return match.replace(url, () => staticUrl)
    },
  )

  return { processedStylesheet, fontFiles }
}

function cjkFallback(theme: Theme): string {
  const cjk = theme.typography.cjk
  return cjk ? `"${getFontSpecificationName(cjk)}", ` : ""
}

export function joinStyles(theme: Theme, ...stylesheet: string[]) {
  return `
${stylesheet.join("\n\n")}

:root {
  --light: ${theme.colors.lightMode.light};
  --lightgray: ${theme.colors.lightMode.lightgray};
  --gray: ${theme.colors.lightMode.gray};
  --darkgray: ${theme.colors.lightMode.darkgray};
  --dark: ${theme.colors.lightMode.dark};
  --secondary: ${theme.colors.lightMode.secondary};
  --tertiary: ${theme.colors.lightMode.tertiary};
  --highlight: ${theme.colors.lightMode.highlight};
  --textHighlight: ${theme.colors.lightMode.textHighlight};

  --titleFont: "${getFontSpecificationName(theme.typography.title || theme.typography.header)}", ${cjkFallback(theme)}${DEFAULT_SANS_SERIF};
  --headerFont: "${getFontSpecificationName(theme.typography.header)}", ${cjkFallback(theme)}${DEFAULT_SANS_SERIF};
  --bodyFont: "${getFontSpecificationName(theme.typography.body)}", ${cjkFallback(theme)}${DEFAULT_SANS_SERIF};
  --codeFont: "${getFontSpecificationName(theme.typography.code)}", ${DEFAULT_MONO};
}

:root[saved-theme="dark"] {
  --light: ${theme.colors.darkMode.light};
  --lightgray: ${theme.colors.darkMode.lightgray};
  --gray: ${theme.colors.darkMode.gray};
  --darkgray: ${theme.colors.darkMode.darkgray};
  --dark: ${theme.colors.darkMode.dark};
  --secondary: ${theme.colors.darkMode.secondary};
  --tertiary: ${theme.colors.darkMode.tertiary};
  --highlight: ${theme.colors.darkMode.highlight};
  --textHighlight: ${theme.colors.darkMode.textHighlight};
}
`
}
