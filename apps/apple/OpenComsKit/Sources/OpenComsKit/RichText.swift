import Foundation

/// An answer's markdown, cut into the blocks a chat shows one below the other. Words inside a block keep their
/// inline marks (bold, links, code), which SwiftUI's own text can draw.
public enum RichBlock: Equatable, Sendable {
    case text(String)
    case heading(String, level: Int)
    /// `mark` is what stands before the line: a dot or its number
    case bullet(String, mark: String, depth: Int)
    case quote(String)
    /// code, and tables, whose columns line up only in letters of one width
    case code(String)
    case line

    public static func parse(_ markdown: String) -> [RichBlock] {
        var out: [RichBlock] = []
        var words: [Substring] = []
        var fence: (mark: Substring, lines: [Substring])?
        var table: [Substring] = []
        func flush() {
            if !words.isEmpty { out.append(.text(words.joined(separator: "\n"))) }
            if !table.isEmpty { out.append(.code(columns(table))) }
            words = []
            table = []
        }
        for line in markdown.replacing("\r\n", with: "\n").split(separator: "\n", omittingEmptySubsequences: false) {
            let bare = line.drop { $0 == " " || $0 == "\t" }
            if let open = fence {
                if bare.hasPrefix(open.mark) {
                    out.append(.code(open.lines.joined(separator: "\n")))
                    fence = nil
                } else {
                    fence!.lines.append(line)
                }
                continue
            }
            if bare.hasPrefix("```") || bare.hasPrefix("~~~") {
                flush()
                fence = (bare.prefix(3), [])
            } else if bare.hasPrefix("|") {
                if table.isEmpty { flush() }
                table.append(bare)
            } else if bare.isEmpty {
                flush()
            } else if let m = bare.wholeMatch(of: #/(#{1,6})\s+(.+?)\s*#*/#) {
                flush()
                out.append(.heading(String(m.2), level: m.1.count))
            } else if bare.wholeMatch(of: #/(-\s*){3,}|(\*\s*){3,}|(_\s*){3,}/#) != nil {
                flush()
                out.append(.line)
            } else if let m = bare.wholeMatch(of: #/([-*+]|\d{1,4}[.)])\s+(.+)/#) {
                flush()
                let depth = min(line.prefix(line.count - bare.count).reduce(0) { $0 + ($1 == "\t" ? 4 : 1) } / 2, 4)
                out.append(.bullet(String(m.2), mark: m.1.first!.isNumber ? String(m.1) : "•", depth: depth))
            } else if let m = bare.wholeMatch(of: #/>\s?(.*)/#) {
                flush()
                if case .quote(let before)? = out.last { out[out.count - 1] = .quote(before + "\n" + m.1) } else { out.append(.quote(String(m.1))) }
            } else {
                if !table.isEmpty { flush() }
                words.append(line)
            }
        }
        // An answer that ends inside a code block still shows it.
        if let fence { out.append(.code(fence.lines.joined(separator: "\n"))) }
        flush()
        return out
    }

    private static func columns(_ rows: [Substring]) -> String {
        let cells = rows.map { row in
            row.split(separator: "|", omittingEmptySubsequences: false).dropFirst().dropLast(row.hasSuffix("|") ? 1 : 0)
                .map { $0.trimmingCharacters(in: .whitespaces) }
        }.filter { !$0.allSatisfy { !$0.isEmpty && $0.allSatisfy { "-: ".contains($0) } } }
        let widths = cells.reduce(into: [Int]()) { w, row in
            for (i, c) in row.enumerated() {
                if i == w.count { w.append(0) }
                w[i] = max(w[i], c.count)
            }
        }
        return cells.map { row in
            zip(row, widths).map { $0.padding(toLength: max($1, $0.count), withPad: " ", startingAt: 0) }.joined(separator: "  ")
                .replacing(#/\s+$/#, with: "")
        }.joined(separator: "\n")
    }

    /// The only addresses a tap may open.
    public static func opens(_ url: URL) -> Bool { ["https", "http", "mailto"].contains(url.scheme?.lowercased() ?? "") }
}
