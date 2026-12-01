/** Elements whose content is kept on one line as written: their spaces are drawn. */
const INLINE = /^<(text|title|desc|style)[\s>/]/
const INLINE_CLOSE = /^<\/(text|title|desc|style)\s*>/

/**
 * Pretty-prints SVG source for reading: one element per line, indented by nesting. Only the space
 * between tags outside text is changed (SVG doesn't draw it); a `<text>` and what it holds stay as
 * written. Source that isn't tag soup comes back unchanged.
 */
export function formatSvg(source: string, indent = '  ') {
  const tokens = source.trim().match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)
  if (!tokens || !source.trim().startsWith('<')) return source
  const lines: string[] = []
  let depth = 0
  let inline = 0
  let line = ''
  let lineDepth = 0
  for (const token of tokens) {
    if (inline) {
      line += token
      if (INLINE.test(token) && !token.endsWith('/>')) inline++
      else if (INLINE_CLOSE.test(token)) inline--
      if (!inline) lines.push(indent.repeat(lineDepth) + line)
      continue
    }
    if (!token.startsWith('<')) {
      if (token.trim()) lines.push(indent.repeat(depth) + token.trim())
      continue
    }
    if (token.startsWith('</')) {
      depth = Math.max(0, depth - 1)
      lines.push(indent.repeat(depth) + token)
      continue
    }
    const opens = !token.endsWith('/>') && !token.startsWith('<?') && !token.startsWith('<!')
    if (opens && INLINE.test(token)) {
      inline = 1
      line = token
      lineDepth = depth
      continue
    }
    lines.push(indent.repeat(depth) + token)
    if (opens) depth++
  }
  if (inline) lines.push(indent.repeat(lineDepth) + line)
  return lines.join('\n')
}
